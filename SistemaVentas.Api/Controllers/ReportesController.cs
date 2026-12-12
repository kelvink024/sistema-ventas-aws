using System.Text;
using Dapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MySqlConnector;
using SistemaVentas.Api.Services;

namespace SistemaVentas.Api.Controllers;

public class RentabilidadProductoDto
{
    public long Id { get; set; }
    public string Codigo { get; set; } = "";
    public string Producto { get; set; } = "";
    public string Rubro { get; set; } = "";
    public int Existencia { get; set; }
    public int StockMinimo { get; set; }
    public int UnidadesVendidas { get; set; }
    public decimal IngresoTotal { get; set; }
    public decimal CostoTotal { get; set; }
    public decimal UtilidadNeta { get; set; }
    public decimal MargenPorcentaje { get; set; }
}

[Authorize(Roles = "superadmin,admin,gerente")]
[ApiController]
[Route("api/[controller]")]
public class ReportesController : ControllerBase
{
    private readonly string _connectionString;

    public ReportesController(IConfiguration config)
    {
        _connectionString = config.GetConnectionString("Default")
            ?? throw new InvalidOperationException("No existe la cadena de conexión Default.");
    }

    [HttpGet("rentabilidad")]
    public async Task<ActionResult<IEnumerable<RentabilidadProductoDto>>> GetRentabilidad(
        [FromQuery] DateTime? desde,
        [FromQuery] DateTime? hasta)
    {
        long tiendaId = HttpContext.ResolverTiendaIdRequerida();
        if (tiendaId <= 0)
            return BadRequest(new { mensaje = "Seleccione un negocio activo." });

        using var conn = new MySqlConnection(_connectionString);
        var datos = await conn.QueryAsync<RentabilidadProductoDto>(
            """
            SELECT a.id AS Id,
                   a.codigo AS Codigo,
                   a.producto AS Producto,
                   a.rubro AS Rubro,
                   a.existencia AS Existencia,
                   IFNULL(a.stock_minimo, 5) AS StockMinimo,
                   IFNULL(SUM(d.cantidad), 0) AS UnidadesVendidas,
                   IFNULL(SUM(d.importe), 0) AS IngresoTotal,
                   IFNULL(SUM(d.cantidad * a.costo), 0) AS CostoTotal,
                   IFNULL(SUM(d.importe - (d.cantidad * a.costo)), 0) AS UtilidadNeta,
                   CASE
                     WHEN IFNULL(SUM(d.importe), 0) > 0
                     THEN ROUND((SUM(d.importe - (d.cantidad * a.costo)) / SUM(d.importe)) * 100, 1)
                     ELSE 0
                   END AS MargenPorcentaje
            FROM articles a
            LEFT JOIN compra_venta_detalles d ON d.producto_id = a.id
            LEFT JOIN compra_ventas cv ON cv.id = d.compra_venta_id
              AND cv.tipo = 'VENTA'
              AND cv.estado = 'COMPLETADA'
              AND cv.tienda_id = @tiendaId
              AND (@desde IS NULL OR cv.created_at >= @desde)
              AND (@hasta IS NULL OR cv.created_at < @hasta)
            WHERE a.tienda_id = @tiendaId
            GROUP BY a.id, a.codigo, a.producto, a.rubro, a.existencia, a.stock_minimo
            ORDER BY UtilidadNeta DESC, UnidadesVendidas DESC;
            """,
            new { tiendaId, desde, hasta });

        return Ok(datos);
    }

    [HttpGet("exportar-csv")]
    public async Task<IActionResult> ExportarCsv(
        [FromQuery] string tipo = "ventas",
        [FromQuery] DateTime? desde = null,
        [FromQuery] DateTime? hasta = null)
    {
        long tiendaId = HttpContext.ResolverTiendaIdRequerida();
        if (tiendaId <= 0)
            return BadRequest(new { mensaje = "Seleccione un negocio activo." });

        using var conn = new MySqlConnection(_connectionString);
        var sb = new StringBuilder();

        if (tipo == "inventario")
        {
            sb.AppendLine("Codigo;Producto;Rubro;Marca;Costo_C$;Precio_C$;Existencia;Stock_Minimo;Valor_Inventario_C$");
            var rows = await conn.QueryAsync(
                """
                SELECT codigo, producto, rubro, marca, costo, precio, existencia, IFNULL(stock_minimo, 5) AS stock_minimo
                FROM articles WHERE tienda_id = @tiendaId ORDER BY producto;
                """,
                new { tiendaId });

            foreach (var r in rows)
            {
                decimal valor = (decimal)r.costo * (int)r.existencia;
                sb.AppendLine($"{Esc(r.codigo)};{Esc(r.producto)};{Esc(r.rubro)};{Esc(r.marca)};{r.costo};{r.precio};{r.existencia};{r.stock_minimo};{valor:F2}");
            }
        }
        else if (tipo == "kardex")
        {
            sb.AppendLine("Fecha;Codigo;Producto;Movimiento;Referencia;Cantidad;Stock_Anterior;Stock_Nuevo;Usuario;Observacion");
            var rows = await conn.QueryAsync(
                """
                SELECT k.fecha, a.codigo, a.producto, k.tipo_movimiento, k.referencia,
                       k.cantidad, k.stock_anterior, k.stock_nuevo, u.name AS usuario, k.observacion
                FROM kardex_movimientos k
                JOIN articles a ON a.id = k.article_id
                JOIN users u ON u.id = k.user_id
                WHERE k.tienda_id = @tiendaId
                  AND (@desde IS NULL OR k.fecha >= @desde)
                  AND (@hasta IS NULL OR k.fecha < @hasta)
                ORDER BY k.id DESC;
                """,
                new { tiendaId, desde, hasta });

            foreach (var r in rows)
            {
                sb.AppendLine($"{r.fecha:yyyy-MM-dd HH:mm};{Esc(r.codigo)};{Esc(r.producto)};{Esc(r.tipo_movimiento)};{Esc(r.referencia)};{r.cantidad};{r.stock_anterior};{r.stock_nuevo};{Esc(r.usuario)};{Esc(r.observacion)}");
            }
        }
        else
        {
            sb.AppendLine("Fecha;Documento;Cliente;Metodo_Pago;Subtotal_C$;Descuento_C$;Total_C$;Estado;Vendedor");
            var rows = await conn.QueryAsync(
                """
                SELECT cv.created_at, cv.codigo_documento, cv.entidad_nombre, cv.metodo_pago,
                       cv.subtotal, cv.descuento, cv.total, cv.estado, u.name AS vendedor
                FROM compra_ventas cv
                JOIN users u ON u.id = cv.user_id
                WHERE cv.tienda_id = @tiendaId
                  AND cv.tipo = 'VENTA'
                  AND (@desde IS NULL OR cv.created_at >= @desde)
                  AND (@hasta IS NULL OR cv.created_at < @hasta)
                ORDER BY cv.id DESC;
                """,
                new { tiendaId, desde, hasta });

            foreach (var r in rows)
            {
                sb.AppendLine($"{r.created_at:yyyy-MM-dd HH:mm};{Esc(r.codigo_documento)};{Esc(r.entidad_nombre)};{Esc(r.metodo_pago)};{r.subtotal};{r.descuento};{r.total};{Esc(r.estado)};{Esc(r.vendedor)}");
            }
        }

        byte[] bytes = Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(sb.ToString())).ToArray();
        return File(bytes, "text/csv; charset=utf-8", $"reporte_{tipo}_{DateTime.Now:yyyyMMdd}.csv");
    }

    private static string Esc(object? val)
    {
        var s = val?.ToString() ?? "";
        return $"\"{s.Replace("\"", "\"\"")}\"";
    }
}
