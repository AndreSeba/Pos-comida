using PosComida.Application;

namespace PosComida.Infrastructure.Services;

/// <summary>Una instancia por petición: el middleware de la API le dice qué negocio es y la base de datos filtra por él.</summary>
public class TenantActual : ITenantActual
{
    public int? NegocioId { get; private set; }
    public void Establecer(int? negocioId) => NegocioId = negocioId;
}
