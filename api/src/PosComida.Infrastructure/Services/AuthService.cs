using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using PosComida.Application;
using PosComida.Domain;
using PosComida.Infrastructure.Persistence;

namespace PosComida.Infrastructure.Services;

public class JwtOptions
{
    public string Key { get; set; } = "";
    public string Issuer { get; set; } = "PosComida";
    public string Audience { get; set; } = "PosComida";
    public int HorasAdmin { get; set; } = 8;
    /// <summary>Los vendedores trabajan turnos largos en una tablet; se les da una sesión más larga.</summary>
    public int HorasVentas { get; set; } = 14;
}

public class AuthService(PosDbContext db, IOptions<JwtOptions> opts, IAuditoriaService auditoria, TenantActual tenant) : IAuthService
{
    private readonly JwtOptions _jwt = opts.Value;
    private const int MaxFallos = 5;
    private static readonly TimeSpan Bloqueo = TimeSpan.FromMinutes(15);
    // se compara contra esto cuando el usuario no existe, para que tarde lo mismo y no delate qué usuarios hay
    private static readonly string HashFalso = BCrypt.Net.BCrypt.HashPassword("clave-que-nadie-usa");

    public async Task<LoginResponse> LoginAsync(LoginRequest req, CancellationToken ct)
    {
        var nombre = (req.Usuario ?? "").Trim().ToLowerInvariant();
        // el usuario es único en toda la plataforma: de él sale el negocio
        var u = nombre.Length is 0 or > 40 ? null
            : await db.Usuarios.IgnoreQueryFilters().Include(x => x.Rol).ThenInclude(r => r!.Permisos).ThenInclude(p => p.Permiso)
                .FirstOrDefaultAsync(x => x.NombreUsuario == nombre && db.Negocios.Any(n => n.Id == x.NegocioId && n.Activo), ct);

        if (u is null)
        {
            BCrypt.Net.BCrypt.Verify(req.Clave ?? "", HashFalso);
            throw new DominioException("Usuario o contraseña incorrectos", 401);
        }
        tenant.Establecer(u.NegocioId); // desde aquí todo lo que se guarde (auditoría, intentos) cae en su negocio

        if (u.BloqueadoHasta is { } hasta && hasta > DateTimeOffset.UtcNow)
        {
            var min = (int)Math.Ceiling((hasta - DateTimeOffset.UtcNow).TotalMinutes);
            await auditoria.RegistrarAsync("Sesion", u.Id.ToString(), "IngresoBloqueado", null, null, "Cuenta bloqueada por intentos fallidos", u.Id, u.Nombre, ct);
            throw new DominioException($"Demasiados intentos fallidos. Espera {min} minuto(s) o pide a tu administrador que te desbloquee.", 423);
        }

        var buena = BCrypt.Net.BCrypt.Verify(req.Clave ?? "", u.PinHash);
        if (!buena || !u.Activo || !u.Rol!.Activo)
        {
            if (!buena)
            {
                u.FallosIngreso++;
                var bloquea = u.FallosIngreso >= MaxFallos;
                if (bloquea) { u.BloqueadoHasta = DateTimeOffset.UtcNow + Bloqueo; u.FallosIngreso = 0; }
                await db.SaveChangesAsync(ct);
                await auditoria.RegistrarAsync("Sesion", u.Id.ToString(), "IngresoFallido", null, null, bloquea ? "Contraseña incorrecta: cuenta bloqueada 15 minutos" : "Contraseña incorrecta", u.Id, u.Nombre, ct);
            }
            throw new DominioException("Usuario o contraseña incorrectos", 401);
        }

        if (u.FallosIngreso != 0 || u.BloqueadoHasta is not null)
        {
            u.FallosIngreso = 0;
            u.BloqueadoHasta = null;
            await db.SaveChangesAsync(ct);
        }

        var permisos = u.Rol!.Permisos.Select(p => p.Permiso!.Codigo).OrderBy(c => c, StringComparer.Ordinal).ToList();
        var horas = permisos.Contains(Permisos.PanelAdmin) ? _jwt.HorasAdmin : _jwt.HorasVentas;
        var expira = DateTimeOffset.UtcNow.AddHours(horas);
        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, u.Id.ToString()), new(ClaimTypes.Name, u.Nombre), new(ClaimTypes.Role, u.Rol.Nombre),
            new("negocio", u.NegocioId.ToString()),
        };
        claims.AddRange(permisos.Select(p => new Claim("permiso", p)));
        var cred = new SigningCredentials(new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_jwt.Key)), SecurityAlgorithms.HmacSha256);
        var token = new JwtSecurityToken(_jwt.Issuer, _jwt.Audience, claims, expires: expira.UtcDateTime, signingCredentials: cred);
        var codigo = await db.Negocios.Where(n => n.Id == u.NegocioId).Select(n => n.Codigo).FirstAsync(ct);
        await auditoria.RegistrarAsync("Sesion", u.Id.ToString(), "Ingreso", null, null, null, u.Id, u.Nombre, ct);
        return new LoginResponse(new JwtSecurityTokenHandler().WriteToken(token), u.Id, u.Nombre, u.Rol.Nombre, expira, permisos, codigo, u.DebeCambiarClave);
    }

    public async Task CambiarClaveAsync(int usuarioId, CambiarClaveDto dto, CancellationToken ct)
    {
        var u = await db.Usuarios.FirstOrDefaultAsync(x => x.Id == usuarioId && x.Activo, ct) ?? throw new DominioException("Sesión inválida", 401);
        if (!BCrypt.Net.BCrypt.Verify(dto.ActualClave ?? "", u.PinHash)) throw new DominioException("La contraseña actual no es correcta", 400);
        var nueva = Credenciales.ValidarClave(dto.NuevaClave);
        if (nueva == dto.ActualClave) throw new DominioException("La contraseña nueva debe ser distinta de la actual.");
        u.PinHash = BCrypt.Net.BCrypt.HashPassword(nueva);
        u.DebeCambiarClave = false;
        await db.SaveChangesAsync(ct);
        await auditoria.RegistrarAsync("Usuario", u.Id.ToString(), "CambioClave", null, null, "La persona cambió su propia contraseña", ct: ct);
    }
}

public class UsuarioService(PosDbContext db, IAuditoriaService auditoria, SesionUsuarioCache sesiones) : IUsuarioService
{
    private static UsuarioDto Mapear(Usuario u) =>
        new(u.Id, u.Nombre, u.NombreUsuario, u.Rol?.Nombre ?? "", u.RolId, u.Activo, u.BloqueadoHasta > DateTimeOffset.UtcNow, u.DebeCambiarClave);

    /// <summary>La foto de la persona para la auditoría: nunca el PIN ni su hash.</summary>
    private object Foto(Usuario u) => new { u.Nombre, u.NombreUsuario, u.RolId, Rol = u.Rol?.Nombre, u.Activo };

    /// <summary>El usuario es único en toda la plataforma, no solo en este negocio.</summary>
    private async Task<string> UsuarioLibreAsync(string? nombreUsuario, int? salvoId, CancellationToken ct)
    {
        var nu = Credenciales.ValidarUsuario(nombreUsuario);
        if (await db.Usuarios.IgnoreQueryFilters().AnyAsync(x => x.NombreUsuario == nu && x.Id != salvoId, ct))
            throw new DominioException("Ese usuario ya está en uso. Prueba con otro.", 409);
        return nu;
    }

    private async Task<Rol> LeerRolAsync(int rolId, CancellationToken ct) =>
        await db.Roles.FirstOrDefaultAsync(r => r.Id == rolId && r.Activo, ct) ?? throw new DominioException("Rol inválido o desactivado");

    public async Task<List<UsuarioDto>> ListarAsync(CancellationToken ct) =>
        await db.Usuarios.AsNoTracking().Include(u => u.Rol).OrderBy(u => u.Rol!.Nombre).ThenBy(u => u.Nombre).Select(u => Mapear(u)).ToListAsync(ct);

    public async Task<UsuarioDto> CrearAsync(UsuarioGuardarDto dto, CancellationToken ct)
    {
        var nombre = dto.Nombre?.Trim() ?? "";
        if (nombre.Length == 0) throw new DominioException("El nombre es obligatorio");
        var clave = Credenciales.ValidarClave(dto.Clave);
        var nombreUsuario = await UsuarioLibreAsync(dto.NombreUsuario, null, ct);
        if (await db.Usuarios.AnyAsync(u => u.Nombre == nombre, ct)) throw new DominioException("Ya existe una persona con ese nombre", 409);
        var rol = await LeerRolAsync(dto.RolId, ct);
        var u = new Usuario { Nombre = nombre, NombreUsuario = nombreUsuario, RolId = rol.Id, Rol = rol, PinHash = BCrypt.Net.BCrypt.HashPassword(clave), Activo = dto.Activo, DebeCambiarClave = true };
        db.Usuarios.Add(u);
        await db.SaveChangesAsync(ct);
        await auditoria.RegistrarAsync("Usuario", u.Id.ToString(), "Crear", null, auditoria.Capturar(Foto(u)), ct: ct);
        return Mapear(u);
    }

    public async Task<UsuarioDto> ActualizarAsync(int id, UsuarioGuardarDto dto, int usuarioActualId, CancellationToken ct)
    {
        var u = await db.Usuarios.Include(x => x.Rol).FirstOrDefaultAsync(x => x.Id == id, ct) ?? throw new DominioException("Usuario no encontrado", 404);
        var nombre = dto.Nombre?.Trim() ?? "";
        if (nombre.Length == 0) throw new DominioException("El nombre es obligatorio");
        if (await db.Usuarios.AnyAsync(x => x.Nombre == nombre && x.Id != id, ct)) throw new DominioException("Ya existe una persona con ese nombre", 409);
        var nombreUsuario = string.IsNullOrWhiteSpace(dto.NombreUsuario) ? u.NombreUsuario : await UsuarioLibreAsync(dto.NombreUsuario, id, ct);
        var rol = await LeerRolAsync(dto.RolId, ct);
        // nadie se quita el acceso a sí mismo: ni se desactiva ni se cambia de rol
        if (id == usuarioActualId && (!dto.Activo || rol.Id != u.RolId))
            throw new DominioException("No puedes desactivarte ni cambiar tu propio rol");

        var antes = auditoria.Capturar(Foto(u));
        u.Nombre = nombre;
        u.NombreUsuario = nombreUsuario;
        u.RolId = rol.Id;
        u.Rol = rol;
        u.Activo = dto.Activo;
        var cambioPin = !string.IsNullOrWhiteSpace(dto.Clave);
        if (cambioPin)
        {
            u.PinHash = BCrypt.Net.BCrypt.HashPassword(Credenciales.ValidarClave(dto.Clave));
            u.DebeCambiarClave = true; // la puso el administrador: la persona elige la suya al entrar
        }
        if (dto.Desbloquear || cambioPin) { u.FallosIngreso = 0; u.BloqueadoHasta = null; }
        await db.SaveChangesAsync(ct);
        sesiones.Invalidar();
        await auditoria.RegistrarAsync("Usuario", u.Id.ToString(), "Actualizar", antes, auditoria.Capturar(Foto(u)), cambioPin ? "Se cambió la contraseña" : dto.Desbloquear ? "Se desbloqueó la cuenta" : null, ct: ct);
        return Mapear(u);
    }
}

public class RolService(PosDbContext db, IAuditoriaService auditoria, SesionUsuarioCache sesiones) : IRolService
{
    private static RolDto Mapear(Rol r, int usuarios) =>
        new(r.Id, r.Nombre, r.Descripcion, r.EsSistema, r.Activo, usuarios, r.Permisos.Select(p => p.Permiso!.Codigo).OrderBy(c => c, StringComparer.Ordinal).ToList());

    private static object Foto(Rol r) => new { r.Nombre, r.Descripcion, r.Activo, Permisos = r.Permisos.Select(p => p.Permiso!.Codigo).OrderBy(c => c, StringComparer.Ordinal).ToList() };

    private IQueryable<Rol> ConPermisos() => db.Roles.Include(r => r.Permisos).ThenInclude(p => p.Permiso);

    public async Task<List<RolDto>> ListarAsync(CancellationToken ct)
    {
        var roles = await ConPermisos().AsNoTracking().OrderBy(r => r.Id).ToListAsync(ct);
        var usos = await db.Usuarios.Where(u => u.Activo).GroupBy(u => u.RolId).Select(g => new { g.Key, N = g.Count() }).ToDictionaryAsync(x => x.Key, x => x.N, ct);
        return roles.Select(r => Mapear(r, usos.GetValueOrDefault(r.Id))).ToList();
    }

    public async Task<List<PermisoDto>> PermisosDisponiblesAsync(CancellationToken ct) =>
        await db.Permisos.AsNoTracking().OrderBy(p => p.Grupo).ThenBy(p => p.Nombre).Select(p => new PermisoDto(p.Codigo, p.Nombre, p.Grupo)).ToListAsync(ct);

    private async Task<Dictionary<string, Permiso>> LeerPermisosAsync(List<string>? codigos, CancellationToken ct)
    {
        var pedidos = (codigos ?? []).Distinct().ToList();
        var permisos = await db.Permisos.Where(p => pedidos.Contains(p.Codigo)).ToDictionaryAsync(p => p.Codigo, ct);
        if (permisos.Count != pedidos.Count) throw new DominioException("Hay un permiso que no existe");
        return permisos;
    }

    private static string LeerNombre(string? nombre)
    {
        var n = (nombre ?? "").Trim();
        if (n.Length == 0) throw new DominioException("El nombre del rol es obligatorio");
        if (n.Length > 40) throw new DominioException("El nombre puede tener hasta 40 caracteres");
        return n;
    }

    public async Task<RolDto> CrearAsync(RolGuardarDto dto, CancellationToken ct)
    {
        var nombre = LeerNombre(dto.Nombre);
        if (await db.Roles.AnyAsync(r => r.Nombre == nombre, ct)) throw new DominioException("Ya existe un rol con ese nombre", 409);
        var permisos = await LeerPermisosAsync(dto.Permisos, ct);
        var r = new Rol { Nombre = nombre, Descripcion = (dto.Descripcion ?? "").Trim(), Activo = dto.Activo, Permisos = permisos.Values.Select(p => new RolPermiso { PermisoId = p.Id, Permiso = p }).ToList() };
        db.Roles.Add(r);
        await db.SaveChangesAsync(ct);
        await auditoria.RegistrarAsync("Rol", r.Id.ToString(), "Crear", null, auditoria.Capturar(Foto(r)), ct: ct);
        return Mapear(r, 0);
    }

    public async Task<RolDto> ActualizarAsync(int id, RolGuardarDto dto, CancellationToken ct)
    {
        var r = await ConPermisos().FirstOrDefaultAsync(x => x.Id == id, ct) ?? throw new DominioException("Rol no encontrado", 404);
        if (r.EsSistema && r.Nombre == Permisos.RolAdministrador) throw new DominioException("El rol Administrador no se puede modificar: siempre tiene todos los permisos.", 409);
        var nombre = LeerNombre(dto.Nombre);
        if (r.EsSistema && nombre != r.Nombre) throw new DominioException("Los roles del sistema conservan su nombre", 409);
        if (await db.Roles.AnyAsync(x => x.Nombre == nombre && x.Id != id, ct)) throw new DominioException("Ya existe un rol con ese nombre", 409);
        var usuarios = await db.Usuarios.CountAsync(u => u.RolId == id && u.Activo, ct);
        if (!dto.Activo && usuarios > 0) throw new DominioException($"No se puede desactivar: {usuarios} persona(s) activa(s) lo usan. Cámbiales el rol primero.", 409);
        var permisos = await LeerPermisosAsync(dto.Permisos, ct);

        var antes = auditoria.Capturar(Foto(r));
        r.Nombre = nombre;
        r.Descripcion = (dto.Descripcion ?? "").Trim();
        r.Activo = dto.Activo;
        db.RolPermisos.RemoveRange(r.Permisos);
        r.Permisos = permisos.Values.Select(p => new RolPermiso { RolId = r.Id, PermisoId = p.Id, Permiso = p }).ToList();
        await db.SaveChangesAsync(ct);
        sesiones.Invalidar(); // quien ya tenía sesión debe volver a entrar con sus permisos nuevos
        await auditoria.RegistrarAsync("Rol", r.Id.ToString(), "Actualizar", antes, auditoria.Capturar(Foto(r)), ct: ct);
        return Mapear(r, usuarios);
    }
}
