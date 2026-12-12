using System.ComponentModel.DataAnnotations;
using Dapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MySqlConnector;
using SistemaVentas.Api.Services;

namespace SistemaVentas.Api.Controllers;

public class CajaTurnoDto
{
    public long Id { get; set; }
    public long UserId { get; set; }
    public string Cajero { get; set; } = "";
    public DateTime FechaApertura { get; set; }
    public DateTime? FechaCierre { get; set; }
    public decimal MontoInicial { get; set; }
    public decimal VentasEfectivo { get; set; }
    public decimal VentasTarjetaTransferencia { get; set; }
    public decimal VentasCredito { get; set; }
    public decimal AbonosEfectivo { get; set; }
    public decimal IngresosExtra { get; set; }
    public decimal EgresosExtra { get; set; }
    public decimal EfectivoEsperado { get; set; }
    public decimal? EfectivoContado { get; set; }
    public decimal? Diferencia { get; set; }
    public string? Observaciones { get; set; }
    public string Estado { get; set; } = "ABIERTA";
    public List<CajaMovimientoDto> Movimientos { get; set; } = new();
}

public class CajaMovimientoDto
{
    public long Id { get; set; }
    public string Tipo { get; set; } = "";
    public decimal Monto { get; set; }
    public string Concepto { get; set; } = "";
    public string Usuario { get; set; } = "";
    public DateTime Fecha { get; set; }
}

public class CajaAbrirDto
{
    [Range(0, 99999999.99)]
    public decimal MontoInicial { get; set; }
}

public class CajaMovimientoCreateDto
{
    [Required, RegularExpression("INGRESO|EGRESO")]
    public string Tipo { get; set; } = "EGRESO";

    [Range(0.01, 99999999.99)]
    public decimal Monto { get; set; }

    [Required, StringLength(255)]
    public string Concepto { get; set; } = "";
}

public class CajaCerrarDto
{
    [Range(0, 99999999.99)]
    public decimal EfectivoContado { get; set; }

    [StringLength(500)]
    public string? Observaciones { get; set; }
}

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class CajaController : ControllerBase
{
    private readonly string _connectionString;

    public CajaController(IConfiguration config)
    {
        _connectionString = config.GetConnectionString("Default")
            ?? throw new InvalidOperationException("No existe la cadena de conexión Default.");
    }

    [HttpGet("actual")]
    public async Task<ActionResult<CajaTurnoDto?>> GetTurnoActual()
    {
        long tiendaId = HttpContext.ResolverTiendaIdRequerida();
        if (tiendaId <= 0)
            return BadRequest(new { mensaje = "Seleccione un negocio activo." });

        using var conn = new MySqlConnection(_connectionString);
        var turno = await ObtenerTurnoConCalculoEnVivoAsync(conn, tiendaId, null);
        return Ok(turno);
    }

    [HttpGet("historial")]
    public async Task<ActionResult<IEnumerable<CajaTurnoDto>>> GetHistorial()
    {
        long tiendaId = HttpContext.ResolverTiendaIdRequerida();
        if (tiendaId <= 0)
            return BadRequest(new { mensaje = "Seleccione un negocio activo." });

        using var conn = new MySqlConnection(_connectionString);
        var lista = await conn.QueryAsync<CajaTurnoDto>(
            """
            SELECT ct.id AS Id, ct.user_id AS UserId, u.name AS Cajero,
                   ct.fecha_apertura AS FechaApertura, ct.fecha_cierre AS FechaCierre,
                   ct.monto_inicial AS MontoInicial,
                   ct.ventas_efectivo AS VentasEfectivo,
                   ct.ventas_tarjeta_transferencia AS VentasTarjetaTransferencia,
                   ct.ventas_credito AS VentasCredito,
                   ct.abonos_efectivo AS AbonosEfectivo,
                   ct.ingresos_extra AS IngresosExtra,
                   ct.egresos_extra AS EgresosExtra,
                   ct.efectivo_esperado AS EfectivoEsperado,
                   ct.efectivo_contado AS EfectivoContado,
                   ct.diferencia AS Diferencia,
                   ct.observaciones AS Observaciones,
                   ct.estado AS Estado
            FROM caja_turnos ct
            JOIN users u ON u.id = ct.user_id
            WHERE ct.tienda_id = @tiendaId
            ORDER BY ct.id DESC
            LIMIT 100;
            """,
            new { tiendaId });

        return Ok(lista);
    }

    [HttpPost("abrir")]
    public async Task<ActionResult<CajaTurnoDto>> AbrirCaja(CajaAbrirDto dto)
    {
        var actor = HttpContext.ObtenerActorContexto();
        if (actor is null || actor.TiendaId <= 0)
            return BadRequest(new { mensaje = "Seleccione un negocio activo." });

        using var conn = new MySqlConnection(_connectionString);
        var existente = await conn.ExecuteScalarAsync<long?>(
            "SELECT id FROM caja_turnos WHERE tienda_id = @tiendaId AND estado = 'ABIERTA' LIMIT 1;",
            new { tiendaId = actor.TiendaId });

        if (existente.HasValue)
            return Conflict(new { mensaje = "Ya existe un turno de caja abierto en esta tienda." });

        long id = await conn.ExecuteScalarAsync<long>(
            """
            INSERT INTO caja_turnos
              (tienda_id, user_id, fecha_apertura, monto_inicial, efectivo_esperado, estado)
            VALUES
              (@tiendaId, @userId, NOW(), @montoInicial, @montoInicial, 'ABIERTA');
            SELECT LAST_INSERT_ID();
            """,
            new { tiendaId = actor.TiendaId, userId = actor.Id, montoInicial = dto.MontoInicial });

        var turno = await ObtenerTurnoConCalculoEnVivoAsync(conn, actor.TiendaId, id);
        return Ok(turno);
    }

    [HttpPost("movimiento")]
    public async Task<ActionResult<CajaTurnoDto>> RegistrarMovimiento(CajaMovimientoCreateDto dto)
    {
        var actor = HttpContext.ObtenerActorContexto();
        if (actor is null || actor.TiendaId <= 0)
            return BadRequest(new { mensaje = "Seleccione un negocio activo." });

        using var conn = new MySqlConnection(_connectionString);
        long? turnoId = await conn.ExecuteScalarAsync<long?>(
            "SELECT id FROM caja_turnos WHERE tienda_id = @tiendaId AND estado = 'ABIERTA' ORDER BY id DESC LIMIT 1;",
            new { tiendaId = actor.TiendaId });

        if (!turnoId.HasValue)
            return BadRequest(new { mensaje = "Debe abrir un turno de caja antes de registrar movimientos de efectivo." });

        await conn.ExecuteAsync(
            """
            INSERT INTO caja_movimientos (tienda_id, turno_id, user_id, tipo, monto, concepto, fecha)
            VALUES (@tiendaId, @turnoId, @userId, @tipo, @monto, @concepto, NOW());
            """,
            new
            {
                tiendaId = actor.TiendaId,
                turnoId = turnoId.Value,
                userId = actor.Id,
                tipo = dto.Tipo,
                monto = dto.Monto,
                concepto = dto.Concepto.Trim()
            });

        var turno = await ObtenerTurnoConCalculoEnVivoAsync(conn, actor.TiendaId, turnoId.Value);
        return Ok(turno);
    }

    [HttpPost("cerrar")]
    public async Task<ActionResult<CajaTurnoDto>> CerrarCaja(CajaCerrarDto dto)
    {
        var actor = HttpContext.ObtenerActorContexto();
        if (actor is null || actor.TiendaId <= 0)
            return BadRequest(new { mensaje = "Seleccione un negocio activo." });

        using var conn = new MySqlConnection(_connectionString);
        var turno = await ObtenerTurnoConCalculoEnVivoAsync(conn, actor.TiendaId, null);

        if (turno is null)
            return NotFound(new { mensaje = "No hay ningún turno de caja abierto para cerrar." });

        decimal diferencia = Math.Round(dto.EfectivoContado - turno.EfectivoEsperado, 2);

        await conn.ExecuteAsync(
            """
            UPDATE caja_turnos
            SET fecha_cierre = NOW(),
                ventas_efectivo = @VentasEfectivo,
                ventas_tarjeta_transferencia = @VentasTarjetaTransferencia,
                ventas_credito = @VentasCredito,
                abonos_efectivo = @AbonosEfectivo,
                ingresos_extra = @IngresosExtra,
                egresos_extra = @EgresosExtra,
                efectivo_esperado = @EfectivoEsperado,
                efectivo_contado = @EfectivoContado,
                diferencia = @diferencia,
                observaciones = @Observaciones,
                estado = 'CERRADA'
            WHERE id = @Id;
            """,
            new
            {
                turno.Id,
                turno.VentasEfectivo,
                turno.VentasTarjetaTransferencia,
                turno.VentasCredito,
                turno.AbonosEfectivo,
                turno.IngresosExtra,
                turno.EgresosExtra,
                turno.EfectivoEsperado,
                EfectivoContado = dto.EfectivoContado,
                diferencia,
                Observaciones = string.IsNullOrWhiteSpace(dto.Observaciones) ? null : dto.Observaciones.Trim()
            });

        turno.FechaCierre = DateTime.Now;
        turno.EfectivoContado = dto.EfectivoContado;
        turno.Diferencia = diferencia;
        turno.Observaciones = dto.Observaciones;
        turno.Estado = "CERRADA";

        return Ok(turno);
    }

    private static async Task<CajaTurnoDto?> ObtenerTurnoConCalculoEnVivoAsync(
        MySqlConnection conn, long tiendaId, long? turnoId)
    {
        var turno = await conn.QueryFirstOrDefaultAsync<CajaTurnoDto>(
            """
            SELECT ct.id AS Id, ct.user_id AS UserId, u.name AS Cajero,
                   ct.fecha_apertura AS FechaApertura, ct.fecha_cierre AS FechaCierre,
                   ct.monto_inicial AS MontoInicial,
                   ct.efectivo_contado AS EfectivoContado,
                   ct.diferencia AS Diferencia,
                   ct.observaciones AS Observaciones,
                   ct.estado AS Estado
            FROM caja_turnos ct
            JOIN users u ON u.id = ct.user_id
            WHERE ct.tienda_id = @tiendaId
              AND (@turnoId IS NULL AND ct.estado = 'ABIERTA' OR ct.id = @turnoId)
            ORDER BY ct.id DESC
            LIMIT 1;
            """,
            new { tiendaId, turnoId });

        if (turno is null) return null;

        var ventas = await conn.QueryFirstAsync<(decimal Efectivo, decimal Digital, decimal Credito)>(
            """
            SELECT
              IFNULL(SUM(CASE WHEN metodo_pago = 'Efectivo' THEN total ELSE 0 END), 0) AS Efectivo,
              IFNULL(SUM(CASE WHEN metodo_pago IN ('Tarjeta', 'Transferencia') THEN total ELSE 0 END), 0) AS Digital,
              IFNULL(SUM(CASE WHEN metodo_pago = 'Credito' THEN total ELSE 0 END), 0) AS Credito
            FROM compra_ventas
            WHERE tienda_id = @tiendaId
              AND tipo = 'VENTA'
              AND estado = 'COMPLETADA'
              AND (turno_id = @tid OR (turno_id IS NULL AND created_at >= @apertura));
            """,
            new { tiendaId, tid = turno.Id, apertura = turno.FechaApertura });

        decimal abonosEfectivo = await conn.ExecuteScalarAsync<decimal>(
            """
            SELECT IFNULL(SUM(monto), 0)
            FROM client_abonos
            WHERE tienda_id = @tiendaId
              AND metodo_pago = 'Efectivo'
              AND (turno_id = @tid OR (turno_id IS NULL AND fecha >= @apertura));
            """,
            new { tiendaId, tid = turno.Id, apertura = turno.FechaApertura });

        var movs = (await conn.QueryAsync<CajaMovimientoDto>(
            """
            SELECT cm.id AS Id, cm.tipo AS Tipo, cm.monto AS Monto,
                   cm.concepto AS Concepto, u.name AS Usuario, cm.fecha AS Fecha
            FROM caja_movimientos cm
            JOIN users u ON u.id = cm.user_id
            WHERE cm.turno_id = @tid
            ORDER BY cm.id DESC;
            """,
            new { tid = turno.Id })).ToList();

        turno.VentasEfectivo = ventas.Efectivo;
        turno.VentasTarjetaTransferencia = ventas.Digital;
        turno.VentasCredito = ventas.Credito;
        turno.AbonosEfectivo = abonosEfectivo;
        turno.IngresosExtra = movs.Where(m => m.Tipo == "INGRESO").Sum(m => m.Monto);
        turno.EgresosExtra = movs.Where(m => m.Tipo == "EGRESO").Sum(m => m.Monto);
        turno.EfectivoEsperado = Math.Round(
            turno.MontoInicial + turno.VentasEfectivo + turno.AbonosEfectivo + turno.IngresosExtra - turno.EgresosExtra, 2);
        turno.Movimientos = movs;

        return turno;
    }
}
