using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SistemaVentas.Api.Services;

namespace SistemaVentas.Api.Controllers;

[Authorize(Roles = "superadmin,admin")]
[ApiController]
[Route("api/Users")]
public class SolicitudesController : ControllerBase
{
    private readonly IUserService _service;

    public SolicitudesController(IUserService service)
    {
        _service = service;
    }

    private Actor? ObtenerActor()
    {
        var sub = User.FindFirst("sub")?.Value;
        var rol = User.FindFirst("role")?.Value;

        if (!long.TryParse(sub, out var id) || string.IsNullOrEmpty(rol))
            return null;

        long tiendaId = long.TryParse(User.FindFirst("tienda_id")?.Value, out var t) ? t : 1;
        return new Actor(id, rol, tiendaId);
    }

    private IActionResult Responder(UserOpResult<bool> r) => r.Status switch
    {
        UserOpStatus.Ok => NoContent(),
        UserOpStatus.NotFound => NotFound(new { mensaje = r.Message }),
        UserOpStatus.Forbidden => StatusCode(
            StatusCodes.Status403Forbidden, new { mensaje = r.Message }),
        UserOpStatus.Conflict => Conflict(new { mensaje = r.Message }),
        _ => BadRequest(new { mensaje = r.Message })
    };

    [HttpPost("{id:long}/aprobar")]
    public async Task<IActionResult> Aprobar(long id)
    {
        var actor = ObtenerActor();
        if (actor is null) return Unauthorized();

        return Responder(await _service.ResolverSolicitudAsync(actor, id, true));
    }

    [HttpPost("{id:long}/rechazar")]
    public async Task<IActionResult> Rechazar(long id)
    {
        var actor = ObtenerActor();
        if (actor is null) return Unauthorized();

        return Responder(await _service.ResolverSolicitudAsync(actor, id, false));
    }
}
