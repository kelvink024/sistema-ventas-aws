using System.ComponentModel.DataAnnotations;
using Dapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MySqlConnector;
using SistemaVentas.Api.Services;

namespace SistemaVentas.Api.Controllers;

public class ClienteDto
{
    public long Id { get; set; }
    public string Nombre { get; set; } = "";
    public string? Cedula { get; set; }
    public string? Telefono { get; set; }
    public string? Direccion { get; set; }
    public decimal LimiteCredito { get; set; }
    public decimal SaldoPendiente { get; set; }
    public bool Activo { get; set; } = true;
}

public class ClienteUpsertDto
{
    [Required, StringLength(200)]
    public string Nombre { get; set; } = "";

    [StringLength(50)]
    public string? Cedula { get; set; }

    [StringLength(50)]
    public string? Telefono { get; set; }

    [StringLength(255)]
    public string? Direccion { get; set; }

    [Range(0, 99999999.99)]
    public decimal LimiteCredito { get; set; }

    public bool Activo { get; set; } = true;
}

public class ClienteAbonoDto
{
    public long Id { get; set; }
    public decimal Monto { get; set; }
    public string MetodoPago { get; set; } = "";
    public string? Nota { get; set; }
    public string Usuario { get; set; } = "";
    public DateTime Fecha { get; set; }
}

public class ClienteAbonoCreateDto
{
    [Range(0.01, 99999999.99)]
    public decimal Monto { get; set; }

    [Required, RegularExpression("Efectivo|Tarjeta|Transferencia")]
    public string MetodoPago { get; set; } = "Efectivo";

    [StringLength(255)]
    public string? Nota { get; set; }
}

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class ClientesController : ControllerBase
{
    private readonly string _connectionString;

    public ClientesController(IConfiguration config)
    {
        _connectionString = config.GetConnectionString("Default")
            ?? throw new InvalidOperationException("No existe la cadena de conexión Default.");
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<ClienteDto>>> GetClientes([FromQuery] string? buscar)
    {
        long tiendaId = HttpContext.ResolverTiendaIdRequerida();
        if (tiendaId <= 0)
            return BadRequest(new { mensaje = "Seleccione un negocio activo." });

        string? q = string.IsNullOrWhiteSpace(buscar) ? null : buscar.Trim();
        using var conn = new MySqlConnection(_connectionString);
        var lista = await conn.QueryAsync<ClienteDto>(
            """
            SELECT id AS Id, nombre AS Nombre, cedula AS Cedula,
                   telefono AS Telefono, direccion AS Direccion,
                   limite_credito AS LimiteCredito,
                   saldo_pendiente AS SaldoPendiente,
                   activo AS Activo
            FROM clients
            WHERE tienda_id = @tiendaId
              AND (@q IS NULL
                   OR nombre LIKE CONCAT('%', @q, '%')
                   OR cedula LIKE CONCAT('%', @q, '%')
                   OR telefono LIKE CONCAT('%', @q, '%'))
            ORDER BY saldo_pendiente DESC, nombre ASC;
            """,
            new { tiendaId, q });

        return Ok(lista);
    }

    [HttpPost]
    public async Task<ActionResult<ClienteDto>> CreateCliente(ClienteUpsertDto dto)
    {
        long tiendaId = HttpContext.ResolverTiendaIdRequerida();
        if (tiendaId <= 0)
            return BadRequest(new { mensaje = "Seleccione un negocio activo." });

        using var conn = new MySqlConnection(_connectionString);
        try
        {
            long id = await conn.ExecuteScalarAsync<long>(
                """
                INSERT INTO clients
                  (tienda_id, nombre, cedula, telefono, direccion, limite_credito, saldo_pendiente, activo, created_at, updated_at)
                VALUES
                  (@tiendaId, @Nombre, @Cedula, @Telefono, @Direccion, @LimiteCredito, 0, @Activo, NOW(), NOW());
                SELECT LAST_INSERT_ID();
                """,
                new
                {
                    tiendaId,
                    Nombre = dto.Nombre.Trim(),
                    Cedula = string.IsNullOrWhiteSpace(dto.Cedula) ? null : dto.Cedula.Trim(),
                    Telefono = string.IsNullOrWhiteSpace(dto.Telefono) ? null : dto.Telefono.Trim(),
                    Direccion = string.IsNullOrWhiteSpace(dto.Direccion) ? null : dto.Direccion.Trim(),
                    dto.LimiteCredito,
                    Activo = dto.Activo ? 1 : 0
                });

            var creado = await conn.QueryFirstAsync<ClienteDto>(
                "SELECT id AS Id, nombre AS Nombre, cedula AS Cedula, telefono AS Telefono, direccion AS Direccion, limite_credito AS LimiteCredito, saldo_pendiente AS SaldoPendiente, activo AS Activo FROM clients WHERE id = @id;",
                new { id });

            return Ok(creado);
        }
        catch (MySqlException ex) when (ex.Number == 1062)
        {
            return Conflict(new { mensaje = "Ya existe un cliente registrado con esa cédula o RUC." });
        }
    }

    [HttpPut("{id:long}")]
    public async Task<ActionResult<ClienteDto>> UpdateCliente(long id, ClienteUpsertDto dto)
    {
        long tiendaId = HttpContext.ResolverTiendaIdRequerida();
        if (tiendaId <= 0)
            return BadRequest(new { mensaje = "Seleccione un negocio activo." });

        using var conn = new MySqlConnection(_connectionString);
        int filas = await conn.ExecuteAsync(
            """
            UPDATE clients
            SET nombre = @Nombre,
                cedula = @Cedula,
                telefono = @Telefono,
                direccion = @Direccion,
                limite_credito = @LimiteCredito,
                activo = @Activo,
                updated_at = NOW()
            WHERE id = @id AND tienda_id = @tiendaId;
            """,
            new
            {
                id,
                tiendaId,
                Nombre = dto.Nombre.Trim(),
                Cedula = string.IsNullOrWhiteSpace(dto.Cedula) ? null : dto.Cedula.Trim(),
                Telefono = string.IsNullOrWhiteSpace(dto.Telefono) ? null : dto.Telefono.Trim(),
                Direccion = string.IsNullOrWhiteSpace(dto.Direccion) ? null : dto.Direccion.Trim(),
                dto.LimiteCredito,
                Activo = dto.Activo ? 1 : 0
            });

        if (filas == 0)
            return NotFound(new { mensaje = "Cliente no encontrado." });

        var actualizado = await conn.QueryFirstAsync<ClienteDto>(
            "SELECT id AS Id, nombre AS Nombre, cedula AS Cedula, telefono AS Telefono, direccion AS Direccion, limite_credito AS LimiteCredito, saldo_pendiente AS SaldoPendiente, activo AS Activo FROM clients WHERE id = @id;",
            new { id });

        return Ok(actualizado);
    }

    [HttpGet("{id:long}/abonos")]
    public async Task<ActionResult<IEnumerable<ClienteAbonoDto>>> GetAbonos(long id)
    {
        long tiendaId = HttpContext.ResolverTiendaIdRequerida();
        using var conn = new MySqlConnection(_connectionString);
        var abonos = await conn.QueryAsync<ClienteAbonoDto>(
            """
            SELECT a.id AS Id, a.monto AS Monto, a.metodo_pago AS MetodoPago,
                   a.nota AS Nota, u.name AS Usuario, a.fecha AS Fecha
            FROM client_abonos a
            JOIN users u ON u.id = a.user_id
            WHERE a.client_id = @id AND a.tienda_id = @tiendaId
            ORDER BY a.id DESC;
            """,
            new { id, tiendaId });

        return Ok(abonos);
    }

    [HttpPost("{id:long}/abonos")]
    public async Task<IActionResult> RegistrarAbono(long id, ClienteAbonoCreateDto dto)
    {
        var actor = HttpContext.ObtenerActorContexto();
        if (actor is null || actor.TiendaId <= 0)
            return BadRequest(new { mensaje = "Seleccione un negocio activo." });

        using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync();
        using var tx = await conn.BeginTransactionAsync();

        var cli = await conn.QueryFirstOrDefaultAsync<(long Id, decimal SaldoPendiente)>(
            "SELECT id AS Id, saldo_pendiente AS SaldoPendiente FROM clients WHERE id = @id AND tienda_id = @tiendaId FOR UPDATE;",
            new { id, tiendaId = actor.TiendaId }, tx);

        if (cli.Id == 0)
            return NotFound(new { mensaje = "Cliente no encontrado." });

        if (dto.Monto > cli.SaldoPendiente)
            return BadRequest(new { mensaje = $"El abono (C$ {dto.Monto:N2}) supera el saldo pendiente (C$ {cli.SaldoPendiente:N2})." });

        long? turnoId = await conn.ExecuteScalarAsync<long?>(
            "SELECT id FROM caja_turnos WHERE tienda_id = @tiendaId AND estado = 'ABIERTA' ORDER BY id DESC LIMIT 1;",
            new { tiendaId = actor.TiendaId }, tx);

        decimal nuevoSaldo = Math.Round(cli.SaldoPendiente - dto.Monto, 2);

        await conn.ExecuteAsync(
            "UPDATE clients SET saldo_pendiente = @nuevoSaldo, updated_at = NOW() WHERE id = @id;",
            new { nuevoSaldo, id }, tx);

        await conn.ExecuteAsync(
            """
            INSERT INTO client_abonos (tienda_id, client_id, user_id, turno_id, monto, metodo_pago, nota, fecha)
            VALUES (@tiendaId, @clientId, @userId, @turnoId, @monto, @metodoPago, @nota, NOW());
            """,
            new
            {
                tiendaId = actor.TiendaId,
                clientId = id,
                userId = actor.Id,
                turnoId,
                monto = dto.Monto,
                metodoPago = dto.MetodoPago,
                nota = string.IsNullOrWhiteSpace(dto.Nota) ? null : dto.Nota.Trim()
            }, tx);

        await tx.CommitAsync();
        return Ok(new { mensaje = "Abono registrado correctamente.", saldoPendiente = nuevoSaldo });
    }
}
