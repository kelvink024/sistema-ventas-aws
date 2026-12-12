using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SistemaVentas.Api.DTOs;
using SistemaVentas.Api.Services;

namespace SistemaVentas.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly IAuthService _authService;

    public AuthController(IAuthService authService)
    {
        _authService = authService;
    }

    [AllowAnonymous]
    [HttpPost("login")]
    public async Task<IActionResult> Login(LoginDto dto)
    {
        var result = await _authService.LoginAsync(dto);

        if (result is null)
        {
            if (await _authService.TiendaSuspendidaAsync(dto))
            return StatusCode(StatusCodes.Status403Forbidden, new
            {
                mensaje = "El servicio de este negocio se encuentra suspendido temporalmente. Contacte al administrador."
            });

        if (await _authService.CuentaPendienteAsync(dto))
            {
                return StatusCode(StatusCodes.Status403Forbidden, new
                {
                    mensaje = "Su cuenta está pendiente de aprobación por un administrador."
                });
            }

            return Unauthorized(new
            {
                mensaje = "Usuario o contraseña incorrectos."
            });
        }

        return Ok(result);
    }

    [Authorize]
    [HttpGet("me")]
    public IActionResult Me()
    {
        return Ok(new
        {
            id = User.FindFirst("sub")?.Value,
            name = User.FindFirst("name")?.Value,
            username = User.FindFirst("username")?.Value,
            email = User.FindFirst("email")?.Value,
            role = User.FindFirst("role")?.Value,
            tiendaId = User.FindFirst("tienda_id")?.Value
        });
    }
}
