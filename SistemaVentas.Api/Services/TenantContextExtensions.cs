using System.Security.Claims;
using Microsoft.AspNetCore.Http;

namespace SistemaVentas.Api.Services;

public static class TenantContextExtensions
{
    public static long? ResolverTiendaIdOpcional(this HttpContext httpContext)
    {
        var user = httpContext.User;
        var rol = user.FindFirst("role")?.Value ?? "";
        var esDemo = user.FindFirst("es_demo")?.Value == "true";

        if (rol == "superadmin" || esDemo)
        {
            if (httpContext.Request.Headers.TryGetValue("X-Tienda-Id", out var headerVal) &&
                long.TryParse(headerVal.FirstOrDefault(), out var tiendaHeader) &&
                tiendaHeader > 0)
            {
                return tiendaHeader;
            }
            return null;
        }

        var tiendaClaim = user.FindFirst("tienda_id")?.Value;
        return long.TryParse(tiendaClaim, out var t) && t > 0 ? t : 1;
    }

    public static long ResolverTiendaIdRequerida(this HttpContext httpContext)
    {
        return httpContext.ResolverTiendaIdOpcional() ?? 0;
    }

    public static Actor? ObtenerActorContexto(this HttpContext httpContext)
    {
        var user = httpContext.User;
        var sub = user.FindFirst("sub")?.Value;
        var rol = user.FindFirst("role")?.Value;

        if (!long.TryParse(sub, out var id) || string.IsNullOrEmpty(rol))
            return null;

        long tiendaId = httpContext.ResolverTiendaIdRequerida();
        return new Actor(id, rol, tiendaId);
    }
}
