using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using PosComida.Application;

namespace PosComida.Api.Controllers;

/// <summary>
/// Alta y suspensión de negocios. No usa el PIN de ningún negocio: se protege con una clave propia de la plataforma
/// (variable de entorno Plataforma__Clave). Si esa clave no está configurada, estas direcciones no existen.
/// </summary>
[ApiController]
[AllowAnonymous]
[EnableRateLimiting("login")]
[Route("api/plataforma")]
public class PlataformaController(INegocioService svc, IConfiguration config) : ControllerBase
{
    private void Exigir()
    {
        var clave = config["Plataforma:Clave"] ?? "";
        if (clave.Length < 8) throw new DominioException("No encontrado", 404);
        var enviada = Request.Headers["X-Plataforma-Clave"].ToString();
        // comparación de tiempo constante: no se puede adivinar la clave midiendo cuánto tarda la respuesta
        var a = SHA256.HashData(Encoding.UTF8.GetBytes(clave));
        var b = SHA256.HashData(Encoding.UTF8.GetBytes(enviada));
        if (!CryptographicOperations.FixedTimeEquals(a, b)) throw new DominioException("Clave de la plataforma incorrecta", 401);
    }

    [HttpGet("negocios")]
    public Task<List<NegocioDto>> Listar(CancellationToken ct) { Exigir(); return svc.ListarAsync(ct); }

    [HttpPost("negocios")]
    public Task<NegocioDto> Crear(NegocioCrearDto dto, CancellationToken ct) { Exigir(); return svc.CrearAsync(dto, ct); }

    [HttpPut("negocios/{id:int}/activo")]
    public Task<NegocioDto> Activo(int id, [FromBody] ActivoDto dto, CancellationToken ct) { Exigir(); return svc.CambiarActivoAsync(id, dto.Activo, ct); }
}

public record ActivoDto(bool Activo);
