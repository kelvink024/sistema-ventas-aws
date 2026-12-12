using SistemaVentas.Api.DTOs;

namespace SistemaVentas.Api.Services;

public interface IUserService
{
    Task<UserOpResult<IEnumerable<UserDto>>> ListAsync(Actor actor);
    Task<UserOpResult<UserDto>> GetByIdAsync(Actor actor, long id);
    Task<UserOpResult<UserDto>> CreateAsync(Actor actor, UserCreateDto dto);
    Task<UserOpResult<bool>> UpdateAsync(Actor actor, long id, UserUpdateDto dto);
    Task<UserOpResult<bool>> SetEstadoAsync(Actor actor, long id, bool activo);
    Task<UserOpResult<bool>> ResetPasswordAsync(Actor actor, long id, string password);
    Task<bool> RegistrarSolicitudAsync(RegisterRequestDto dto);
    Task<UserOpResult<bool>> ResolverSolicitudAsync(Actor actor, long id, bool aprobar);
}
