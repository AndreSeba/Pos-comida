using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using PosComida.Infrastructure.Persistence;
using PosComida.Infrastructure.Services;

namespace PosComida.Api.Middleware;

/// <summary>
/// Decide a qué negocio pertenece cada petición (después de esto, la base de datos solo muestra los datos de ese negocio):
///  1) con sesión: el negocio que viaja firmado dentro del token, que nadie puede cambiar;
///  2) un cliente en su mesa: el negocio dueño del código secreto del QR;
///  3) pantalla de inicio y carta pública: el código del negocio que manda el navegador (X-Negocio).
/// Un negocio suspendido no se resuelve: sus mesas, su carta y su inicio de sesión dejan de responder.
/// </summary>
public class TenantMiddleware(RequestDelegate next)
{
    private const string PrefijoMesa = "/api/publico/mesa/";

    public async Task InvokeAsync(HttpContext ctx, TenantActual tenant, PosDbContext db)
    {
        int? id = null;
        if (ctx.User.Identity?.IsAuthenticated == true)
        {
            if (int.TryParse(ctx.User.FindFirstValue("negocio"), out var n)) id = n;
        }
        else
        {
            var ruta = ctx.Request.Path.Value ?? "";
            var token = ruta.StartsWith(PrefijoMesa, StringComparison.OrdinalIgnoreCase) ? ruta[PrefijoMesa.Length..].Split('/')[0] : ctx.Request.Headers["X-Mesa-Token"].ToString();
            var codigo = ctx.Request.Headers["X-Negocio"].ToString().Trim().ToLowerInvariant();
            if (token.Length is > 0 and <= 64)
            {
                id = await db.Mesas.IgnoreQueryFilters().AsNoTracking()
                    .Where(m => m.Token == token && db.Negocios.Any(x => x.Id == m.NegocioId && x.Activo))
                    .Select(m => (int?)m.NegocioId).FirstOrDefaultAsync(ctx.RequestAborted);
            }
            else if (codigo.Length is > 0 and <= 40)
            {
                id = await db.Negocios.AsNoTracking().Where(x => x.Codigo == codigo && x.Activo).Select(x => (int?)x.Id).FirstOrDefaultAsync(ctx.RequestAborted);
            }
            else if (ruta.Equals("/api/publico/carta", StringComparison.OrdinalIgnoreCase))
            {
                // los enlaces «/carta» que ya se compartieron antes de haber varios negocios siguen funcionando mientras haya uno solo
                var activos = await db.Negocios.AsNoTracking().Where(x => x.Activo).Select(x => x.Id).Take(2).ToListAsync(ctx.RequestAborted);
                if (activos.Count == 1) id = activos[0];
            }
        }
        tenant.Establecer(id);
        await next(ctx);
    }
}
