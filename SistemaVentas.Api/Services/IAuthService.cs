using SistemaVentas.Api.DTOs;

namespace SistemaVentas.Api.Services;

public interface IAuthService
{
    Task<LoginResponseDto?> LoginAsync(LoginDto dto);
    Task<bool> CuentaPendienteAsync(LoginDto dto);
    Task<bool> TiendaSuspendidaAsync(LoginDto dto);
}
