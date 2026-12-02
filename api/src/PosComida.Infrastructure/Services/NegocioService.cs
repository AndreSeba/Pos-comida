using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using PosComida.Application;
using PosComida.Domain;
using PosComida.Infrastructure.Persistence;
using PosComida.Infrastructure.Seed;

namespace PosComida.Infrastructure.Services;

public partial class NegocioService(PosDbContext db, TenantActual tenant) : INegocioService
{
    [GeneratedRegex("^[a-z0-9]+(-[a-z0-9]+)*$")] private static partial Regex FormaCodigo();
    [GeneratedRegex("[^a-z0-9]+")] private static partial Regex NoAlfanumerico();

    /// <summary>Palabras que ya son direcciones de la aplicación y no pueden ser el código de un negocio.</summary>
    private static readonly string[] Reservados = ["api", "carta", "mesa", "plataforma", "assets", "admin", "login"];

    public static string CodigoDe(string texto)
    {
        var s = texto.Trim().ToLowerInvariant().Normalize(NormalizationForm.FormD);
        s = new string(s.Where(c => CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark).ToArray());
        return NoAlfanumerico().Replace(s, "-").Trim('-');
    }

    public async Task<List<NegocioDto>> ListarAsync(CancellationToken ct)
    {
        var negocios = await db.Negocios.AsNoTracking().OrderBy(n => n.Id).ToListAsync(ct);
        var nombres = await db.Configuraciones.IgnoreQueryFilters().AsNoTracking().ToDictionaryAsync(c => c.NegocioId, c => c.Negocio, ct);
        var usuarios = await db.Usuarios.IgnoreQueryFilters().Where(u => u.Activo).GroupBy(u => u.NegocioId)
            .Select(g => new { g.Key, N = g.Count() }).ToDictionaryAsync(x => x.Key, x => x.N, ct);
        return negocios.Select(n => new NegocioDto(n.Id, n.Codigo, nombres.GetValueOrDefault(n.Id, n.Codigo), n.Activo, n.Creado, usuarios.GetValueOrDefault(n.Id))).ToList();
    }

    public async Task<NegocioDto> CrearAsync(NegocioCrearDto dto, CancellationToken ct)
    {
        var nombre = dto.Nombre?.Trim() ?? "";
        if (nombre.Length is 0 or > 80) throw new DominioException("Escribe el nombre del negocio (hasta 80 letras).");
        var codigo = string.IsNullOrWhiteSpace(dto.Codigo) ? CodigoDe(nombre) : dto.Codigo.Trim().ToLowerInvariant();
        if (codigo.Length is < 3 or > 40 || !FormaCodigo().IsMatch(codigo))
            throw new DominioException("El código debe tener de 3 a 40 letras minúsculas, números o guiones (ej. super-chef).");
        if (Reservados.Contains(codigo)) throw new DominioException("Ese código está reservado. Elige otro.");
        var adminNombre = string.IsNullOrWhiteSpace(dto.AdminNombre) ? "Admin" : dto.AdminNombre.Trim();
        var adminUsuario = Credenciales.ValidarUsuario(dto.AdminUsuario);
        var clave = Credenciales.ValidarClave(dto.AdminClave);
        if (await db.Usuarios.IgnoreQueryFilters().AnyAsync(u => u.NombreUsuario == adminUsuario, ct)) throw new DominioException("Ese usuario ya está en uso. Prueba con otro.", 409);
        if (await db.Negocios.AnyAsync(n => n.Codigo == codigo, ct)) throw new DominioException("Ya existe un negocio con ese código.", 409);

        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var negocio = new Negocio { Codigo = codigo };
        db.Negocios.Add(negocio);
        await db.SaveChangesAsync(ct);

        tenant.Establecer(negocio.Id);
        await SeguridadSeed.AsegurarRolesAsync(db, ct);
        var rolAdmin = await db.Roles.Where(r => r.Nombre == Permisos.RolAdministrador).Select(r => r.Id).FirstAsync(ct);
        db.Configuraciones.Add(new Configuracion { Id = negocio.Id, Negocio = nombre });
        db.Usuarios.Add(new Usuario { Nombre = adminNombre, NombreUsuario = adminUsuario, RolId = rolAdmin, PinHash = BCrypt.Net.BCrypt.HashPassword(clave), DebeCambiarClave = true });
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return new NegocioDto(negocio.Id, negocio.Codigo, nombre, true, negocio.Creado, 1);
    }

    public async Task<NegocioDto> CambiarActivoAsync(int id, bool activo, CancellationToken ct)
    {
        var n = await db.Negocios.FirstOrDefaultAsync(x => x.Id == id, ct) ?? throw new DominioException("Negocio no encontrado", 404);
        n.Activo = activo;
        await db.SaveChangesAsync(ct);
        return (await ListarAsync(ct)).First(x => x.Id == id);
    }
}
