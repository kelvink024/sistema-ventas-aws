using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SistemaVentas.Api.DTOs;
using SistemaVentas.Api.Services;

namespace SistemaVentas.Api.Controllers;

[Authorize(Roles = "superadmin,admin,gerente,cliente")]
[ApiController]
[Route("api/[controller]")]
public class VentasController : ControllerBase
{
    private readonly IVentaService _service;

    public VentasController(IVentaService service)
    {
        _service = service;
    }

    private Actor? ObtenerActor() => HttpContext.ObtenerActorContexto();

    private IActionResult Responder<T>(
        UserOpResult<T> resultado, Func<T, IActionResult>? exito = null)
    {
        return resultado.Status switch
        {
            UserOpStatus.Ok => exito is null ? Ok(resultado.Value) : exito(resultado.Value!),
            UserOpStatus.NotFound => NotFound(new { mensaje = resultado.Message }),
            UserOpStatus.Forbidden => StatusCode(
                StatusCodes.Status403Forbidden, new { mensaje = resultado.Message }),
            UserOpStatus.Conflict => Conflict(new { mensaje = resultado.Message }),
            _ => BadRequest(new { mensaje = resultado.Message })
        };
    }

    [HttpGet]
    public async Task<IActionResult> List(
        [FromQuery] DateOnly? desde,
        [FromQuery] DateOnly? hasta,
        [FromQuery] string? buscar)
    {
        var actor = ObtenerActor();
        if (actor is null) return Unauthorized();

        DateTime? d = desde?.ToDateTime(TimeOnly.MinValue);
        DateTime? h = hasta?.AddDays(1).ToDateTime(TimeOnly.MinValue);

        return Responder(await _service.ListAsync(actor, d, h, buscar));
    }

    [HttpGet("{id:long}")]
    public async Task<IActionResult> GetById(long id)
    {
        var actor = ObtenerActor();
        if (actor is null) return Unauthorized();

        return Responder(await _service.GetByIdAsync(actor, id));
    }

    [HttpPost]
    public async Task<IActionResult> Create(VentaCreateDto dto)
    {
        var actor = ObtenerActor();
        if (actor is null) return Unauthorized();

        var resultado = await _service.CreateAsync(actor, dto);
        return Responder(resultado, creada =>
            CreatedAtAction(nameof(GetById), new { id = creada.Id }, creada));
    }

    [HttpPost("{id:long}/anular")]
    [Authorize(Roles = "superadmin,admin,gerente")]
    public async Task<IActionResult> Anular(long id)
    {
        var actor = ObtenerActor();
        if (actor is null) return Unauthorized();

        return Responder(await _service.AnularAsync(actor, id));
    }
}
