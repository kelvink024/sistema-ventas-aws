using SistemaVentas.Api.DTOs;

namespace SistemaVentas.Api.Services;

public interface IVentaService
{
    Task<UserOpResult<IEnumerable<VentaListDto>>> ListAsync(
        Actor actor, DateTime? desde, DateTime? hasta, string? buscar);

    Task<UserOpResult<VentaDto>> GetByIdAsync(Actor actor, long id);

    Task<UserOpResult<VentaDto>> CreateAsync(Actor actor, VentaCreateDto dto);

    Task<UserOpResult<VentaDto>> AnularAsync(Actor actor, long id);
}
