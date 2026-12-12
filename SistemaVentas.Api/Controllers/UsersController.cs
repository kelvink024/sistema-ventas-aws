using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SistemaVentas.Api.DTOs;
using SistemaVentas.Api.Services;

namespace SistemaVentas.Api.Controllers;

[Authorize(Roles = "superadmin,admin,gerente")]
[ApiController]
[Route("api/[controller]")]
public class UsersController : ControllerBase
{
    private readonly IUserService _service;

    public UsersController(IUserService service)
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
    public async Task<IActionResult> List()
    {
        var actor = ObtenerActor();
        if (actor is null) return Unauthorized();

        return Responder(await _service.ListAsync(actor));
    }

    [HttpGet("{id:long}")]
    public async Task<IActionResult> GetById(long id)
    {
        var actor = ObtenerActor();
        if (actor is null) return Unauthorized();

        return Responder(await _service.GetByIdAsync(actor, id));
    }

    [HttpPost]
    public async Task<IActionResult> Create(UserCreateDto dto)
    {
        var actor = ObtenerActor();
        if (actor is null) return Unauthorized();

        var resultado = await _service.CreateAsync(actor, dto);
        return Responder(resultado, creado =>
            CreatedAtAction(nameof(GetById), new { id = creado.Id }, creado));
    }

    [HttpPut("{id:long}")]
    public async Task<IActionResult> Update(long id, UserUpdateDto dto)
    {
        var actor = ObtenerActor();
        if (actor is null) return Unauthorized();

        return Responder(await _service.UpdateAsync(actor, id, dto), _ => NoContent());
    }

    [HttpPatch("{id:long}/estado")]
    public async Task<IActionResult> Estado(long id, UserEstadoDto dto)
    {
        var actor = ObtenerActor();
        if (actor is null) return Unauthorized();

        return Responder(await _service.SetEstadoAsync(actor, id, dto.Activo), _ => NoContent());
    }

    [HttpPut("{id:long}/password")]
    public async Task<IActionResult> Password(long id, UserPasswordDto dto)
    {
        var actor = ObtenerActor();
        if (actor is null) return Unauthorized();

        return Responder(
            await _service.ResetPasswordAsync(actor, id, dto.Password), _ => NoContent());
    }
}
