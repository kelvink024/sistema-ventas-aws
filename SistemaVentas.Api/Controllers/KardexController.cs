using System.ComponentModel.DataAnnotations;
using Dapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MySqlConnector;
using SistemaVentas.Api.Services;

namespace SistemaVentas.Api.Controllers;

public class KardexMovimientoDto
{
    public long Id { get; set; }
    public long ArticleId { get; set; }
    public string Codigo { get; set; } = "";
    public string Producto { get; set; } = "";
    public string Usuario { get; set; } = "";
    public string TipoMovimiento { get; set; } = "";
    public string? Referencia { get; set; }
    public int Cantidad { get; set; }
    public int StockAnterior { get; set; }
    public int StockNuevo { get; set; }
    public decimal? CostoUnitario { get; set; }
    public string? Observacion { get; set; }
    public DateTime Fecha { get; set; }
}

public class KardexAjusteDto
{
    [Range(1, long.MaxValue)]
    public long ArticleId { get; set; }

    [Required, RegularExpression("AJUSTE_ENTRADA|AJUSTE_SALIDA")]
    public string TipoMovimiento { get; set; } = "AJUSTE_SALIDA";

    [Range(1, 100000)]
    public int Cantidad { get; set; }

    [Required, StringLength(255)]
    public string Observacion { get; set; } = "";
}

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class KardexController : ControllerBase
{
    private readonly string _connectionString;

    public KardexController(IConfiguration config)
    {
        _connectionString = config.GetConnectionString("Default")
            ?? throw new InvalidOperationException("No existe la cadena de conexión Default.");
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<KardexMovimientoDto>>> GetMovimientos(
        [FromQuery] long? articleId,
        [FromQuery] string? tipo)
    {
        long tiendaId = HttpContext.ResolverTiendaIdRequerida();
        if (tiendaId <= 0)
            return BadRequest(new { mensaje = "Seleccione un negocio activo." });

        using var conn = new MySqlConnection(_connectionString);
        var lista = await conn.QueryAsync<KardexMovimientoDto>(
            """
            SELECT k.id AS Id, k.article_id AS ArticleId,
                   a.codigo AS Codigo, a.producto AS Producto,
                   u.name AS Usuario, k.tipo_movimiento AS TipoMovimiento,
                   k.referencia AS Referencia, k.cantidad AS Cantidad,
                   k.stock_anterior AS StockAnterior, k.stock_nuevo AS StockNuevo,
                   k.costo_unitario AS CostoUnitario, k.observacion AS Observacion,
                   k.fecha AS Fecha
            FROM kardex_movimientos k
            JOIN articles a ON a.id = k.article_id
            JOIN users u ON u.id = k.user_id
            WHERE k.tienda_id = @tiendaId
              AND (@articleId IS NULL OR k.article_id = @articleId)
              AND (@tipo IS NULL OR @tipo = '' OR k.tipo_movimiento = @tipo)
            ORDER BY k.id DESC
            LIMIT 300;
            """,
            new { tiendaId, articleId, tipo });

        return Ok(lista);
    }

    [Authorize(Roles = "superadmin,admin,gerente")]
    [HttpPost("ajuste")]
    public async Task<IActionResult> RegistrarAjuste(KardexAjusteDto dto)
    {
        var actor = HttpContext.ObtenerActorContexto();
        if (actor is null || actor.TiendaId <= 0)
            return BadRequest(new { mensaje = "Seleccione un negocio activo." });

        using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync();
        using var tx = await conn.BeginTransactionAsync();

        var art = await conn.QueryFirstOrDefaultAsync<(long Id, int Existencia, decimal Costo)>(
            "SELECT id AS Id, existencia AS Existencia, costo AS Costo FROM articles WHERE id = @aid AND tienda_id = @tiendaId FOR UPDATE;",
            new { aid = dto.ArticleId, tiendaId = actor.TiendaId }, tx);

        if (art.Id == 0)
            return NotFound(new { mensaje = "Producto no encontrado en esta tienda." });

        int delta = dto.TipoMovimiento == "AJUSTE_ENTRADA" ? dto.Cantidad : -dto.Cantidad;
        int stockNuevo = art.Existencia + delta;

        if (stockNuevo < 0)
            return Conflict(new { mensaje = $"Stock insuficiente para rebajar {dto.Cantidad} unidades (actual: {art.Existencia})." });

        await conn.ExecuteAsync(
            "UPDATE articles SET existencia = @stockNuevo, updated_at = NOW() WHERE id = @aid;",
            new { stockNuevo, aid = art.Id }, tx);

        await conn.ExecuteAsync(
            """
            INSERT INTO kardex_movimientos
              (tienda_id, article_id, user_id, tipo_movimiento, referencia, cantidad, stock_anterior, stock_nuevo, costo_unitario, observacion, fecha)
            VALUES
              (@tiendaId, @articleId, @userId, @tipo, 'AJUSTE-MANUAL', @delta, @stockAnterior, @stockNuevo, @costo, @obs, NOW());
            """,
            new
            {
                tiendaId = actor.TiendaId,
                articleId = art.Id,
                userId = actor.Id,
                tipo = dto.TipoMovimiento,
                delta,
                stockAnterior = art.Existencia,
                stockNuevo,
                costo = art.Costo,
                obs = dto.Observacion.Trim()
            }, tx);

        await tx.CommitAsync();
        return Ok(new { mensaje = "Ajuste registrado en Kardex.", stockNuevo });
    }
}
