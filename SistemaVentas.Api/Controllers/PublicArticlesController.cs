using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SistemaVentas.Api.DTOs;
using SistemaVentas.Api.Services;

namespace SistemaVentas.Api.Controllers;

[AllowAnonymous]
[ApiController]
[Route("api/public/articles")]
public class PublicArticlesController : ControllerBase
{
    private readonly IArticleService _service;

    public PublicArticlesController(IArticleService service)
    {
        _service = service;
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<ArticleDto>>> GetAll(
        [FromQuery] long tiendaId = 1, [FromQuery] string? buscar = null, [FromQuery] string? rubro = null)
    {
        return Ok(await _service.GetAllAsync(tiendaId, buscar, rubro));
    }

    [HttpGet("{id:long}")]
    public async Task<ActionResult<ArticleDto>> GetById(long id, [FromQuery] long tiendaId = 1)
    {
        var article = await _service.GetByIdAsync(tiendaId, id);
        if (article is null)
            return NotFound(new { mensaje = "Producto no encontrado." });
        return Ok(article);
    }
}
