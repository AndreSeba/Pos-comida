namespace PosComida.Application;

/// <summary>El negocio al que pertenece la petición en curso (null = ninguno).</summary>
public interface ITenantActual
{
    int? NegocioId { get; }
}

public record NegocioDto(int Id, string Codigo, string Nombre, bool Activo, DateTimeOffset Creado, int Usuarios);
public record NegocioCrearDto(string? Nombre, string? Codigo, string? AdminNombre, string? AdminUsuario, string? AdminClave);

/// <summary>Administración de la plataforma: dar de alta y suspender negocios. Solo lo usa quien tiene la clave de la plataforma.</summary>
public interface INegocioService
{
    Task<List<NegocioDto>> ListarAsync(CancellationToken ct);
    Task<NegocioDto> CrearAsync(NegocioCrearDto dto, CancellationToken ct);
    Task<NegocioDto> CambiarActivoAsync(int id, bool activo, CancellationToken ct);
}
