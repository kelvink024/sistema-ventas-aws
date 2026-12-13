using System.Text.RegularExpressions;
using Dapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MySqlConnector;
using SistemaVentas.Api.DTOs;
using SistemaVentas.Api.Services;

namespace SistemaVentas.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class TiendaController : ControllerBase
{
    private readonly string _connectionString;
    private readonly IWebHostEnvironment _env;

    public TiendaController(IConfiguration config, IWebHostEnvironment env)
    {
        _connectionString = config.GetConnectionString("Default")
            ?? throw new InvalidOperationException("No existe la cadena de conexión Default.");
        _env = env;
    }

    [Authorize(Roles = "superadmin,gerente")]
    [HttpGet("todas")]
    public async Task<ActionResult<IEnumerable<TiendaDto>>> GetTodas()
    {
        var rol = User.FindFirst("role")?.Value;
        var esDemo = User.FindFirst("es_demo")?.Value == "true";
        if (rol != "superadmin" && !esDemo) return Forbid();
        using var conn = new MySqlConnection(_connectionString);
        var lista = await conn.QueryAsync<TiendaDto>(
            """
            SELECT t.id AS Id,
                   t.nombre AS Nombre,
                   t.ruc AS Ruc,
                   t.direccion AS Direccion,
                   t.telefono AS Telefono,
                   t.mensaje_pie AS MensajePie,
                   t.logo_url AS LogoUrl,
                   IFNULL(t.activa, 1) AS Activa,
                   (SELECT COUNT(*) FROM users u WHERE u.tienda_id = t.id) AS TotalUsuarios,
                   (SELECT COUNT(*) FROM articles a WHERE a.tienda_id = t.id) AS TotalProductos,
                   IFNULL((SELECT SUM(cv.total) FROM compra_ventas cv WHERE cv.tienda_id = t.id AND cv.tipo = 'VENTA' AND cv.estado = 'COMPLETADA'), 0) AS TotalVentas
            FROM tiendas t
            ORDER BY t.id ASC;
            """);
        return Ok(lista);
    }

    [Authorize(Roles = "superadmin")]
    [HttpPost]
    public async Task<ActionResult<TiendaDto>> CreateTienda(TiendaCreateDto dto)
    {
        if (dto.CrearAdmin)
        {
            if (string.IsNullOrWhiteSpace(dto.AdminName))
                return BadRequest(new { mensaje = "El nombre completo del administrador es obligatorio." });
            if (string.IsNullOrWhiteSpace(dto.AdminUsername) ||
                !Regex.IsMatch(dto.AdminUsername.Trim(), @"^[a-zA-Z0-9._-]+$"))
                return BadRequest(new { mensaje = "El usuario del administrador solo puede contener letras, números, puntos o guiones." });
            if (string.IsNullOrWhiteSpace(dto.AdminPassword) || dto.AdminPassword.Length < 6)
                return BadRequest(new { mensaje = "La contraseña del administrador debe tener al menos 6 caracteres." });
        }

        using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync();
        using var tx = await conn.BeginTransactionAsync();

        try
        {
            long id = await conn.ExecuteScalarAsync<long>(
                """
                INSERT INTO tiendas (nombre, ruc, direccion, telefono, mensaje_pie, activa, created_at, updated_at)
                VALUES (@Nombre, @Ruc, @Direccion, @Telefono, @MensajePie, 1, NOW(), NOW());
                SELECT LAST_INSERT_ID();
                """,
                new
                {
                    Nombre = dto.Nombre.Trim(),
                    Ruc = string.IsNullOrWhiteSpace(dto.Ruc) ? null : dto.Ruc.Trim(),
                    Direccion = string.IsNullOrWhiteSpace(dto.Direccion) ? "Nicaragua" : dto.Direccion.Trim(),
                    Telefono = string.IsNullOrWhiteSpace(dto.Telefono) ? null : dto.Telefono.Trim(),
                    MensajePie = string.IsNullOrWhiteSpace(dto.MensajePie) ? "¡Gracias por su preferencia!" : dto.MensajePie.Trim()
                }, tx);

            int totalUsuarios = 0;

            if (dto.CrearAdmin)
            {
                int? rolId = await conn.ExecuteScalarAsync<int?>(
                    "SELECT id FROM roles WHERE name = 'admin';", transaction: tx);

                if (rolId is null)
                {
                    await tx.RollbackAsync();
                    return BadRequest(new { mensaje = "El rol 'admin' no está configurado en la base de datos." });
                }

                string hash = BCrypt.Net.BCrypt.HashPassword(dto.AdminPassword!, 11);
                string username = dto.AdminUsername!.Trim().ToLowerInvariant();
                string? correo = string.IsNullOrWhiteSpace(dto.AdminEmail) ? null : dto.AdminEmail.Trim();

                await conn.ExecuteAsync(
                    """
                    INSERT INTO users
                      (name, username, email, password, role, role_id, tienda_id, must_change_password,
                       is_active, status, created_at, updated_at)
                    VALUES
                      (@AdminName, @username, @correo, @hash, 'admin', @rolId, @id, 0,
                       1, 'Activo', NOW(), NOW());
                    """,
                    new
                    {
                        AdminName = dto.AdminName!.Trim(),
                        username,
                        correo,
                        hash,
                        rolId,
                        id
                    }, tx);

                totalUsuarios = 1;
            }

            await tx.CommitAsync();

            var creada = await conn.QueryFirstAsync<TiendaDto>(
                """
                SELECT id AS Id, nombre AS Nombre, ruc AS Ruc,
                       direccion AS Direccion, telefono AS Telefono,
                       mensaje_pie AS MensajePie, logo_url AS LogoUrl,
                       IFNULL(activa, 1) AS Activa
                FROM tiendas WHERE id = @id;
                """, new { id });

            creada.TotalUsuarios = totalUsuarios;
            return Ok(creada);
        }
        catch (MySqlException ex) when (ex.Number == 1062)
        {
            await tx.RollbackAsync();
            return Conflict(new { mensaje = "Ya existe un usuario registrado con ese username." });
        }
    }

    [Authorize(Roles = "superadmin")]
    [HttpPut("{id:long}")]
    public async Task<ActionResult<TiendaDto>> UpdateTiendaPorId(long id, TiendaUpdateDto dto)
    {
        using var conn = new MySqlConnection(_connectionString);
        int filas = await conn.ExecuteAsync(
            """
            UPDATE tiendas
            SET nombre = @Nombre,
                ruc = @Ruc,
                direccion = @Direccion,
                telefono = @Telefono,
                mensaje_pie = @MensajePie,
                updated_at = NOW()
            WHERE id = @id;
            """,
            new
            {
                id,
                Nombre = dto.Nombre.Trim(),
                Ruc = string.IsNullOrWhiteSpace(dto.Ruc) ? null : dto.Ruc.Trim(),
                Direccion = string.IsNullOrWhiteSpace(dto.Direccion) ? null : dto.Direccion.Trim(),
                Telefono = string.IsNullOrWhiteSpace(dto.Telefono) ? null : dto.Telefono.Trim(),
                MensajePie = string.IsNullOrWhiteSpace(dto.MensajePie) ? null : dto.MensajePie.Trim()
            });

        if (filas == 0)
            return NotFound(new { mensaje = "Negocio no encontrado." });

        var actualizada = await conn.QueryFirstAsync<TiendaDto>(
            """
            SELECT t.id AS Id, t.nombre AS Nombre, t.ruc AS Ruc,
                   t.direccion AS Direccion, t.telefono AS Telefono,
                   t.mensaje_pie AS MensajePie, t.logo_url AS LogoUrl,
                   IFNULL(t.activa, 1) AS Activa,
                   (SELECT COUNT(*) FROM users u WHERE u.tienda_id = t.id) AS TotalUsuarios,
                   (SELECT COUNT(*) FROM articles a WHERE a.tienda_id = t.id) AS TotalProductos,
                   IFNULL((SELECT SUM(cv.total) FROM compra_ventas cv WHERE cv.tienda_id = t.id AND cv.tipo = 'VENTA' AND cv.estado = 'COMPLETADA'), 0) AS TotalVentas
            FROM tiendas t WHERE t.id = @id;
            """, new { id });

        return Ok(actualizada);
    }

    [Authorize(Roles = "superadmin")]
    [HttpPatch("{id:long}/estado")]
    public async Task<IActionResult> SetEstadoTienda(long id, TiendaEstadoDto dto)
    {
        using var conn = new MySqlConnection(_connectionString);
        int filas = await conn.ExecuteAsync(
            "UPDATE tiendas SET activa = @Activa, updated_at = NOW() WHERE id = @id;",
            new { id, Activa = dto.Activa ? 1 : 0 });

        if (filas == 0)
            return NotFound(new { mensaje = "Negocio no encontrado." });

        return Ok(new { id, activa = dto.Activa });
    }

    [HttpGet("mi-tienda")]
    public async Task<ActionResult<TiendaDto>> GetMiTienda()
    {
        long? tiendaId = HttpContext.ResolverTiendaIdOpcional();
        if (!tiendaId.HasValue)
            return Ok(null);

        using var conn = new MySqlConnection(_connectionString);
        var tienda = await conn.QueryFirstOrDefaultAsync<TiendaDto>(
            """
            SELECT id AS Id, nombre AS Nombre, ruc AS Ruc,
                   direccion AS Direccion, telefono AS Telefono,
                   mensaje_pie AS MensajePie, logo_url AS LogoUrl,
                   IFNULL(activa, 1) AS Activa
            FROM tiendas
            WHERE id = @tiendaId;
            """,
            new { tiendaId = tiendaId.Value });

        if (tienda is null)
            return NotFound(new { mensaje = "Tienda no encontrada." });

        return Ok(tienda);
    }

    [Authorize(Roles = "superadmin,admin,gerente")]
    [HttpPut("mi-tienda")]
    public async Task<ActionResult<TiendaDto>> UpdateMiTienda(TiendaUpdateDto dto)
    {
        long? tiendaId = HttpContext.ResolverTiendaIdOpcional();
        if (!tiendaId.HasValue)
            return BadRequest(new { mensaje = "Seleccione primero un negocio para editar sus datos." });

        using var conn = new MySqlConnection(_connectionString);

        await conn.ExecuteAsync(
            """
            UPDATE tiendas
            SET nombre = @Nombre,
                ruc = @Ruc,
                direccion = @Direccion,
                telefono = @Telefono,
                mensaje_pie = @MensajePie,
                updated_at = NOW()
            WHERE id = @tiendaId;
            """,
            new
            {
                tiendaId = tiendaId.Value,
                Nombre = dto.Nombre.Trim(),
                Ruc = string.IsNullOrWhiteSpace(dto.Ruc) ? null : dto.Ruc.Trim(),
                Direccion = string.IsNullOrWhiteSpace(dto.Direccion) ? null : dto.Direccion.Trim(),
                Telefono = string.IsNullOrWhiteSpace(dto.Telefono) ? null : dto.Telefono.Trim(),
                MensajePie = string.IsNullOrWhiteSpace(dto.MensajePie) ? null : dto.MensajePie.Trim()
            });

        return await GetMiTienda();
    }

    [Authorize(Roles = "superadmin,admin,gerente")]
    [HttpPost("mi-tienda/logo")]
    [RequestSizeLimit(5 * 1024 * 1024)]
    public async Task<ActionResult<TiendaDto>> UploadLogo(IFormFile archivo)
    {
        long? tiendaId = HttpContext.ResolverTiendaIdOpcional();
        if (!tiendaId.HasValue)
            return BadRequest(new { mensaje = "Seleccione primero un negocio para subir su logo." });

        if (archivo is null || archivo.Length == 0)
            return BadRequest(new { mensaje = "Seleccione una imagen válida." });

        var ext = Path.GetExtension(archivo.FileName).ToLowerInvariant();
        string[] permitidas = { ".png", ".jpg", ".jpeg", ".webp", ".svg" };
        if (!permitidas.Contains(ext))
            return BadRequest(new { mensaje = "Formato no soportado. Use PNG, JPG, WEBP o SVG." });

        string webRoot = _env.WebRootPath ?? Path.Combine(Directory.GetCurrentDirectory(), "wwwroot");
        string carpetaLogos = Path.Combine(webRoot, "uploads", "logos");
        Directory.CreateDirectory(carpetaLogos);

        string nombreArchivo = $"tienda_{tiendaId.Value}_{DateTimeOffset.UtcNow.ToUnixTimeSeconds()}{ext}";
        string rutaFisica = Path.Combine(carpetaLogos, nombreArchivo);

        await using (var stream = new FileStream(rutaFisica, FileMode.Create))
        {
            await archivo.CopyToAsync(stream);
        }

        string logoUrl = $"/uploads/logos/{nombreArchivo}";

        using var conn = new MySqlConnection(_connectionString);
        await conn.ExecuteAsync(
            "UPDATE tiendas SET logo_url = @logoUrl, updated_at = NOW() WHERE id = @tiendaId;",
            new { logoUrl, tiendaId = tiendaId.Value });

        return await GetMiTienda();
    }
}
