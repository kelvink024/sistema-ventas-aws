using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using SistemaVentas.Api.DTOs;
using SistemaVentas.Api.Services;

namespace SistemaVentas.Api.Controllers;

[ApiController]
[Route("api/Auth")]
public class RegistroController : ControllerBase
{
    private readonly IUserService _users;

    public RegistroController(IUserService users)
    {
        _users = users;
    }

    [AllowAnonymous]
    [EnableRateLimiting("registro")]
    [HttpPost("register")]
    public async Task<IActionResult> Register(RegisterRequestDto dto)
    {
        await _users.RegistrarSolicitudAsync(dto);

        // La misma respuesta exista o no el correo, para no revelar qué cuentas existen
        return Accepted(new
        {
            mensaje = "Solicitud recibida. Un administrador debe aprobar la cuenta antes de que pueda iniciar sesión."
        });
    }
}
