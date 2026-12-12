using Dapper;
using MySqlConnector;
using SistemaVentas.Api.DTOs;

namespace SistemaVentas.Api.Services;

public class CompraService : ICompraService
{
    private readonly string _connectionString;

    public CompraService(IConfiguration config)
    {
        _connectionString = config.GetConnectionString("Default")
            ?? throw new InvalidOperationException("No existe la cadena de conexión Default.");
    }

    private static UserOpResult<T> Fallo<T>(UserOpStatus estado, string mensaje) =>
        UserOpResult<T>.Fail(estado, mensaje);

    public async Task<UserOpResult<IEnumerable<ProveedorDto>>> ListProveedoresAsync(long tiendaId)
    {
        using var conn = new MySqlConnection(_connectionString);
        var lista = await conn.QueryAsync<ProveedorDto>(
            """
            SELECT id AS Id, ruc AS Ruc, nombre_empresa AS NombreEmpresa,
                   contacto_nombre AS ContactoNombre, telefono AS Telefono
            FROM proveedores
            WHERE tienda_id = @tiendaId
            ORDER BY nombre_empresa ASC;
            """,
            new { tiendaId });

        return UserOpResult<IEnumerable<ProveedorDto>>.Success(lista);
    }

    public async Task<UserOpResult<ProveedorDto>> CreateProveedorAsync(long tiendaId, ProveedorCreateDto dto)
    {
        string empresa = dto.NombreEmpresa.Trim();
        string? ruc = string.IsNullOrWhiteSpace(dto.Ruc) ? null : dto.Ruc.Trim();
        string? contacto = string.IsNullOrWhiteSpace(dto.ContactoNombre) ? null : dto.ContactoNombre.Trim();
        string? telefono = string.IsNullOrWhiteSpace(dto.Telefono) ? null : dto.Telefono.Trim();

        using var conn = new MySqlConnection(_connectionString);
        var id = await conn.ExecuteScalarAsync<long>(
            """
            INSERT INTO proveedores (tienda_id, ruc, nombre_empresa, contacto_nombre, telefono, created_at, updated_at)
            VALUES (@tiendaId, @ruc, @empresa, @contacto, @telefono, NOW(), NOW());
            SELECT LAST_INSERT_ID();
            """,
            new { tiendaId, ruc, empresa, contacto, telefono });

        return UserOpResult<ProveedorDto>.Success(new ProveedorDto
        {
            Id = id,
            Ruc = ruc,
            NombreEmpresa = empresa,
            ContactoNombre = contacto,
            Telefono = telefono
        });
    }

    public async Task<UserOpResult<IEnumerable<CompraListDto>>> ListAsync(
        long tiendaId, DateTime? desde, DateTime? hasta, string? buscar)
    {
        string? texto = string.IsNullOrWhiteSpace(buscar) ? null : buscar.Trim();

        using var conn = new MySqlConnection(_connectionString);
        var lista = await conn.QueryAsync<CompraListDto>(
            """
            SELECT id AS Id, numero_factura AS NumeroFactura, proveedor AS Proveedor,
                   fecha AS Fecha, monto_total AS MontoTotal, usuario AS Usuario,
                   created_at AS CreatedAt
            FROM compras
            WHERE tienda_id = @tiendaId
              AND (@desde IS NULL OR fecha >= @desde)
              AND (@hasta IS NULL OR fecha < @hasta)
              AND (@texto IS NULL
                   OR numero_factura LIKE CONCAT('%', @texto, '%')
                   OR proveedor LIKE CONCAT('%', @texto, '%'))
            ORDER BY fecha DESC, id DESC
            LIMIT 500;
            """,
            new { tiendaId, desde, hasta, texto });

        return UserOpResult<IEnumerable<CompraListDto>>.Success(lista);
    }

    public async Task<UserOpResult<CompraDto>> GetByIdAsync(long tiendaId, long id)
    {
        using var conn = new MySqlConnection(_connectionString);
        var compra = await ObtenerCompraAsync(conn, tiendaId, id);
        if (compra is null)
            return Fallo<CompraDto>(UserOpStatus.NotFound, "Compra no encontrada.");

        return UserOpResult<CompraDto>.Success(compra);
    }

    private static async Task<CompraDto?> ObtenerCompraAsync(MySqlConnection conn, long tiendaId, long id)
    {
        var compra = await conn.QueryFirstOrDefaultAsync<CompraDto>(
            """
            SELECT id AS Id, numero_factura AS NumeroFactura, proveedor AS Proveedor,
                   fecha AS Fecha, monto_total AS MontoTotal, usuario AS Usuario,
                   created_at AS CreatedAt
            FROM compras
            WHERE id = @id AND tienda_id = @tiendaId;
            """,
            new { id, tiendaId });

        if (compra is null) return null;

        var detalles = await conn.QueryAsync<CompraDetalleDto>(
            """
            SELECT id AS Id, codigo AS Codigo, producto AS Producto,
                   cantidad AS Cantidad, costo AS Costo, subtotal AS Subtotal
            FROM detalle_compras
            WHERE compra_id = @id
            ORDER BY id ASC;
            """,
            new { id });

        compra.Detalles = detalles.ToList();
        return compra;
    }

    public async Task<UserOpResult<CompraDto>> CreateAsync(
        Actor actor, string nombreUsuario, CompraCreateDto dto)
    {
        if (actor.Role is not ("superadmin" or "admin" or "gerente"))
            return Fallo<CompraDto>(
                UserOpStatus.Forbidden,
                "Solo un administrador o gerente puede registrar compras.");

        string factura = dto.NumeroFactura.Trim();
        string proveedor = dto.Proveedor.Trim();

        var lineas = dto.Items
            .GroupBy(i => i.ProductoId)
            .Select(g => new CompraItemCreateDto
            {
                ProductoId = g.Key,
                Cantidad = g.Sum(x => x.Cantidad),
                CostoUnitario = g.Last().CostoUnitario
            })
            .OrderBy(l => l.ProductoId)
            .ToList();

        using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync();
        using var tx = await conn.BeginTransactionAsync();

        var procesadas = new List<(long ProductoId, string Codigo, string Producto, int Cantidad, decimal Costo, decimal Subtotal)>();
        decimal montoTotal = 0;

        foreach (var linea in lineas)
        {
            var art = await conn.QueryFirstOrDefaultAsync<(long Id, string Codigo, string Producto)>(
                "SELECT id AS Id, codigo AS Codigo, producto AS Producto FROM articles WHERE id = @id AND tienda_id = @tiendaId FOR UPDATE;",
                new { id = linea.ProductoId, tiendaId = actor.TiendaId }, tx);

            if (art.Id == 0)
                return Fallo<CompraDto>(UserOpStatus.Invalid, $"El producto {linea.ProductoId} no pertenece a esta tienda.");

            decimal subtotalLinea = Math.Round(linea.CostoUnitario * linea.Cantidad, 2);
            montoTotal += subtotalLinea;
            procesadas.Add((art.Id, art.Codigo, art.Producto, linea.Cantidad, linea.CostoUnitario, subtotalLinea));
        }

        var compraId = await conn.ExecuteScalarAsync<long>(
            """
            INSERT INTO compras (tienda_id, numero_factura, proveedor, fecha, monto_total, usuario, created_at, updated_at)
            VALUES (@tiendaId, @factura, @proveedor, @fecha, @montoTotal, @usuario, NOW(), NOW());
            SELECT LAST_INSERT_ID();
            """,
            new
            {
                tiendaId = actor.TiendaId,
                factura,
                proveedor,
                fecha = dto.Fecha.ToDateTime(TimeOnly.MinValue),
                montoTotal,
                usuario = string.IsNullOrWhiteSpace(nombreUsuario) ? $"Usuario #{actor.Id}" : nombreUsuario
            },
            tx);

        foreach (var item in procesadas)
        {
            await conn.ExecuteAsync(
                """
                INSERT INTO detalle_compras (compra_id, codigo, producto, cantidad, costo, subtotal, created_at, updated_at)
                VALUES (@compraId, @codigo, @producto, @cantidad, @costo, @subtotal, NOW(), NOW());
                """,
                new
                {
                    compraId,
                    codigo = item.Codigo,
                    producto = item.Producto,
                    cantidad = item.Cantidad,
                    costo = item.Costo,
                    subtotal = item.Subtotal
                },
                tx);

            await conn.ExecuteAsync(
                """
                UPDATE articles
                SET existencia = existencia + @cantidad,
                    costo = @costo,
                    updated_at = NOW()
                WHERE id = @productoId AND tienda_id = @tiendaId;
                """,
                new
                {
                    cantidad = item.Cantidad,
                    costo = item.Costo,
                    productoId = item.ProductoId,
                    tiendaId = actor.TiendaId
                },
                tx);
        }

        await tx.CommitAsync();

        var creada = await ObtenerCompraAsync(conn, actor.TiendaId, compraId);
        return UserOpResult<CompraDto>.Success(creada!);
    }
}
