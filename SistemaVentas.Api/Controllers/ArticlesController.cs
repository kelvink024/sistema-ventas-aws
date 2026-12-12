using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MySqlConnector;
using SistemaVentas.Api.DTOs;
using SistemaVentas.Api.Services;

namespace SistemaVentas.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class ArticlesController : ControllerBase
{
    private readonly IArticleService _service;

    public ArticlesController(IArticleService service)
    {
        _service = service;
    }

    private long ObtenerTiendaId() => HttpContext.ResolverTiendaIdRequerida();

    [HttpGet]
    public async Task<ActionResult<IEnumerable<ArticleDto>>> GetAll(
        [FromQuery] string? buscar, [FromQuery] string? rubro)
    {
        return Ok(await _service.GetAllAsync(ObtenerTiendaId(), buscar, rubro));
    }

    [HttpGet("{id:long}")]
    public async Task<ActionResult<ArticleDto>> GetById(long id)
    {
        var article = await _service.GetByIdAsync(ObtenerTiendaId(), id);
        if (article is null)
            return NotFound(new { mensaje = "Producto no encontrado." });
        return Ok(article);
    }

    [Authorize(Roles = "superadmin,admin,gerente")]
    [HttpPost]
    public async Task<ActionResult<ArticleDto>> Create(ArticleCreateDto dto)
    {
        try
        {
            long tiendaId = ObtenerTiendaId();
            long id = await _service.CreateAsync(tiendaId, dto);
            var creado = await _service.GetByIdAsync(tiendaId, id);
            return CreatedAtAction(nameof(GetById), new { id }, creado);
        }
        catch (MySqlException ex) when (ex.Number == 1062)
        {
            return Conflict(new { mensaje = "El código de producto ya existe en esta tienda." });
        }
    }

    [Authorize(Roles = "superadmin,admin,gerente")]
    [HttpPut("{id:long}")]
    public async Task<IActionResult> Update(long id, ArticleUpdateDto dto)
    {
        try
        {
            bool actualizado = await _service.UpdateAsync(ObtenerTiendaId(), id, dto);
            return actualizado ? NoContent() : NotFound();
        }
        catch (MySqlException ex) when (ex.Number == 1062)
        {
            return Conflict(new { mensaje = "El código de producto ya existe en esta tienda." });
        }
    }

    [Authorize(Roles = "superadmin,admin,gerente")]
    [HttpDelete("{id:long}")]
    public async Task<IActionResult> Delete(long id)
    {
        try
        {
            bool eliminado = await _service.DeleteAsync(ObtenerTiendaId(), id);
            return eliminado ? NoContent() : NotFound();
        }
        catch (MySqlException ex) when (ex.Number == 1451)
        {
            return Conflict(new
            {
                mensaje = "No se puede eliminar porque el producto tiene registros relacionados."
            });
        }
    }
}
