using SistemaVentas.Api.DTOs;

namespace SistemaVentas.Api.Services;

public interface IArticleService
{
    Task<IEnumerable<ArticleDto>> GetAllAsync(long tiendaId, string? buscar = null, string? rubro = null);
    Task<ArticleDto?> GetByIdAsync(long tiendaId, long id);
    Task<long> CreateAsync(long tiendaId, ArticleCreateDto dto);
    Task<bool> UpdateAsync(long tiendaId, long id, ArticleUpdateDto dto);
    Task<bool> DeleteAsync(long tiendaId, long id);
}
