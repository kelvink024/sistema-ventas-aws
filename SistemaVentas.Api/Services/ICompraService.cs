using SistemaVentas.Api.DTOs;

namespace SistemaVentas.Api.Services;

public interface ICompraService
{
    Task<UserOpResult<IEnumerable<ProveedorDto>>> ListProveedoresAsync(long tiendaId);
    Task<UserOpResult<ProveedorDto>> CreateProveedorAsync(long tiendaId, ProveedorCreateDto dto);

    Task<UserOpResult<IEnumerable<CompraListDto>>> ListAsync(
        long tiendaId, DateTime? desde, DateTime? hasta, string? buscar);
    Task<UserOpResult<CompraDto>> GetByIdAsync(long tiendaId, long id);
    Task<UserOpResult<CompraDto>> CreateAsync(Actor actor, string nombreUsuario, CompraCreateDto dto);
}
