using Dapper;
using MySqlConnector;
using SistemaVentas.Api.DTOs;

namespace SistemaVentas.Api.Services;

public class VentaService : IVentaService
{
    private static readonly string[] RolesVenta = { "superadmin", "admin", "gerente", "cliente" };
    private readonly string _connectionString;

    private const string SelectCabecera = """
        SELECT cv.id AS Id, cv.codigo_documento AS CodigoDocumento,
               cv.client_id AS ClientId,
               cv.entidad_nombre AS EntidadNombre,
               cv.subtotal AS Subtotal, cv.descuento AS Descuento, cv.total AS Total,
               cv.metodo_pago AS MetodoPago, cv.estado AS Estado, cv.user_id AS UserId,
               u.name AS Vendedor, cv.created_at AS CreatedAt
        FROM compra_ventas cv
        JOIN users u ON u.id = cv.user_id
        """;

    private const string SelectArticulo = """
        SELECT id AS Id, codigo AS Codigo, producto AS Producto,
               costo AS Costo, precio AS Precio, p_mayorista AS PMayorista,
               c_mayorista AS CMayorista, existencia AS Existencia
        FROM articles
        """;

    private class ArticuloStock
    {
        public long Id { get; set; }
        public string Codigo { get; set; } = "";
        public string Producto { get; set; } = "";
        public decimal Costo { get; set; }
        public decimal Precio { get; set; }
        public decimal PMayorista { get; set; }
        public int CMayorista { get; set; }
        public int Existencia { get; set; }
    }

    public VentaService(IConfiguration config)
    {
        _connectionString = config.GetConnectionString("Default")
            ?? throw new InvalidOperationException("No existe la cadena de conexión Default.");
    }

    private static UserOpResult<T> Fallo<T>(UserOpStatus estado, string mensaje) =>
        UserOpResult<T>.Fail(estado, mensaje);

    public async Task<UserOpResult<IEnumerable<VentaListDto>>> ListAsync(
        Actor actor, DateTime? desde, DateTime? hasta, string? buscar)
    {
        if (!RolesVenta.Contains(actor.Role))
            return Fallo<IEnumerable<VentaListDto>>(
                UserOpStatus.Forbidden, "No tiene permiso para ver ventas.");

        long? userId = actor.Role == "cliente" ? actor.Id : null;
        string? texto = string.IsNullOrWhiteSpace(buscar) ? null : buscar.Trim();

        const string filtros = """
             WHERE cv.tipo = 'VENTA'
               AND cv.tienda_id = @tiendaId
               AND (@userId IS NULL OR cv.user_id = @userId)
               AND (@desde IS NULL OR cv.created_at >= @desde)
               AND (@hasta IS NULL OR cv.created_at < @hasta)
               AND (@texto IS NULL
                    OR cv.codigo_documento LIKE CONCAT('%', @texto, '%')
                    OR cv.entidad_nombre LIKE CONCAT('%', @texto, '%'))
             ORDER BY cv.id DESC
             LIMIT 500;
            """;

        using var conn = new MySqlConnection(_connectionString);
        var lista = await conn.QueryAsync<VentaListDto>(
            SelectCabecera + filtros, new { tiendaId = actor.TiendaId, userId, desde, hasta, texto });

        return UserOpResult<IEnumerable<VentaListDto>>.Success(lista);
    }

    public async Task<UserOpResult<VentaDto>> GetByIdAsync(Actor actor, long id)
    {
        if (!RolesVenta.Contains(actor.Role))
            return Fallo<VentaDto>(UserOpStatus.Forbidden, "No tiene permiso para ver ventas.");

        using var conn = new MySqlConnection(_connectionString);
        var venta = await ObtenerVentaAsync(conn, actor.TiendaId, id);

        if (venta is null || (actor.Role == "cliente" && venta.UserId != actor.Id))
            return Fallo<VentaDto>(UserOpStatus.NotFound, "Venta no encontrada.");

        return UserOpResult<VentaDto>.Success(venta);
    }

    private static async Task<VentaDto?> ObtenerVentaAsync(MySqlConnection conn, long tiendaId, long id)
    {
        var venta = await conn.QueryFirstOrDefaultAsync<VentaDto>(
            SelectCabecera + " WHERE cv.id = @id AND cv.tienda_id = @tiendaId AND cv.tipo = 'VENTA';",
            new { id, tiendaId });

        if (venta is null) return null;

        var detalles = await conn.QueryAsync<VentaDetalleDto>(
            """
            SELECT d.producto_id AS ProductoId, a.codigo AS Codigo,
                   a.producto AS Producto, d.cantidad AS Cantidad,
                   d.precio_unitario AS PrecioUnitario, d.importe AS Importe
            FROM compra_venta_detalles d
            JOIN articles a ON a.id = d.producto_id
            WHERE d.compra_venta_id = @id
            ORDER BY d.id;
            """, new { id });

        venta.Detalles = detalles.ToList();
        return venta;
    }

    public async Task<UserOpResult<VentaDto>> CreateAsync(Actor actor, VentaCreateDto dto)
    {
        if (!RolesVenta.Contains(actor.Role))
            return Fallo<VentaDto>(UserOpStatus.Forbidden, "No tiene permiso para registrar ventas.");

        if (dto.Descuento > 0 && actor.Role == "cliente")
            return Fallo<VentaDto>(
                UserOpStatus.Forbidden,
                "Solo un administrador o gerente puede aplicar descuentos.");

        if (dto.MetodoPago == "Credito" && (!dto.ClientId.HasValue || dto.ClientId.Value <= 0))
            return Fallo<VentaDto>(
                UserOpStatus.Invalid,
                "Debe seleccionar un cliente registrado para vender al crédito.");

        var lineas = dto.Items
            .GroupBy(i => i.ProductoId)
            .Select(g => new VentaItemDto { ProductoId = g.Key, Cantidad = g.Sum(x => x.Cantidad) })
            .OrderBy(l => l.ProductoId)
            .ToList();

        using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync();
        using var tx = await conn.BeginTransactionAsync();

        string comprador = string.IsNullOrWhiteSpace(dto.EntidadNombre)
            ? "PUBLICO GENERAL"
            : dto.EntidadNombre.Trim();

        // Validar cliente si viene seleccionado
        if (dto.ClientId.HasValue && dto.ClientId.Value > 0)
        {
            var cli = await conn.QueryFirstOrDefaultAsync<(long Id, string Nombre, decimal LimiteCredito, decimal SaldoPendiente, bool Activo)>(
                "SELECT id AS Id, nombre AS Nombre, limite_credito AS LimiteCredito, saldo_pendiente AS SaldoPendiente, activo AS Activo FROM clients WHERE id = @cid AND tienda_id = @tiendaId FOR UPDATE;",
                new { cid = dto.ClientId.Value, tiendaId = actor.TiendaId }, tx);

            if (cli.Id == 0 || !cli.Activo)
                return Fallo<VentaDto>(UserOpStatus.Invalid, "El cliente seleccionado no existe o está inactivo.");

            comprador = cli.Nombre;
        }

        // Buscar turno de caja abierto en esta tienda (si existe, vincularlo)
        long? turnoId = await conn.ExecuteScalarAsync<long?>(
            "SELECT id FROM caja_turnos WHERE tienda_id = @tiendaId AND estado = 'ABIERTA' ORDER BY id DESC LIMIT 1;",
            new { tiendaId = actor.TiendaId }, tx);

        var calculadas = new List<(ArticuloStock Art, int Cantidad, decimal Precio, decimal Importe)>();

        foreach (var linea in lineas)
        {
            var art = await conn.QueryFirstOrDefaultAsync<ArticuloStock>(
                SelectArticulo + " WHERE id = @id AND tienda_id = @tiendaId FOR UPDATE;",
                new { id = linea.ProductoId, tiendaId = actor.TiendaId }, tx);

            if (art is null)
                return Fallo<VentaDto>(UserOpStatus.Invalid, $"El producto {linea.ProductoId} no pertenece a esta tienda.");

            if (art.Existencia < linea.Cantidad)
                return Fallo<VentaDto>(
                    UserOpStatus.Conflict,
                    $"Existencia insuficiente de \"{art.Producto}\": disponible {art.Existencia}, solicitado {linea.Cantidad}.");

            bool aplicaMayorista = art.CMayorista > 0 && art.PMayorista > 0 && linea.Cantidad >= art.CMayorista;
            decimal precio = aplicaMayorista ? art.PMayorista : art.Precio;
            decimal importe = Math.Round(precio * linea.Cantidad, 2);

            calculadas.Add((art, linea.Cantidad, precio, importe));
        }

        decimal subtotal = calculadas.Sum(c => c.Importe);
        if (dto.Descuento > subtotal)
            return Fallo<VentaDto>(UserOpStatus.Invalid, "El descuento no puede superar el subtotal.");

        decimal total = Math.Round(subtotal - dto.Descuento, 2);

        if (dto.MetodoPago == "Credito" && dto.ClientId.HasValue)
        {
            var saldoInfo = await conn.QueryFirstAsync<(decimal LimiteCredito, decimal SaldoPendiente)>(
                "SELECT limite_credito AS LimiteCredito, saldo_pendiente AS SaldoPendiente FROM clients WHERE id = @cid;",
                new { cid = dto.ClientId.Value }, tx);

            if (saldoInfo.LimiteCredito > 0 && (saldoInfo.SaldoPendiente + total) > saldoInfo.LimiteCredito)
                return Fallo<VentaDto>(
                    UserOpStatus.Conflict,
                    $"El cliente excede su límite de crédito (Disponible: C$ {(saldoInfo.LimiteCredito - saldoInfo.SaldoPendiente):N2}).");

            await conn.ExecuteAsync(
                "UPDATE clients SET saldo_pendiente = saldo_pendiente + @total, updated_at = NOW() WHERE id = @cid;",
                new { total, cid = dto.ClientId.Value }, tx);
        }

        long ventaId = await conn.ExecuteScalarAsync<long>(
            """
            INSERT INTO compra_ventas
              (tienda_id, client_id, turno_id, tipo, codigo_documento, entidad_nombre, subtotal, descuento, total,
               metodo_pago, estado, user_id, created_at, updated_at)
            VALUES
              (@tiendaId, @clientId, @turnoId, 'VENTA', CONCAT('VT-', DATE_FORMAT(NOW(), '%Y%m%d'), '-', LPAD(FLOOR(RAND()*999999), 6, '0')),
               @comprador, @subtotal, @descuento, @total, @metodoPago, 'COMPLETADA', @userId, NOW(), NOW());
            SELECT LAST_INSERT_ID();
            """,
            new
            {
                tiendaId = actor.TiendaId,
                clientId = dto.ClientId,
                turnoId,
                comprador,
                subtotal,
                descuento = dto.Descuento,
                total,
                metodoPago = dto.MetodoPago,
                userId = actor.Id
            }, tx);

        string codigoDoc = $"VT-{DateTime.Now:yyyyMMdd}-{ventaId:D6}";
        await conn.ExecuteAsync(
            "UPDATE compra_ventas SET codigo_documento = @codigoDoc WHERE id = @ventaId;",
            new { codigoDoc, ventaId }, tx);

        foreach (var item in calculadas)
        {
            await conn.ExecuteAsync(
                """
                INSERT INTO compra_venta_detalles
                  (compra_venta_id, producto_id, cantidad, precio_unitario, importe, created_at, updated_at)
                VALUES
                  (@ventaId, @productoId, @cantidad, @precio, @importe, NOW(), NOW());
                """,
                new
                {
                    ventaId,
                    productoId = item.Art.Id,
                    cantidad = item.Cantidad,
                    precio = item.Precio,
                    importe = item.Importe
                }, tx);

            int stockAnterior = item.Art.Existencia;
            int stockNuevo = stockAnterior - item.Cantidad;

            await conn.ExecuteAsync(
                "UPDATE articles SET existencia = @stockNuevo, updated_at = NOW() WHERE id = @id;",
                new { stockNuevo, id = item.Art.Id }, tx);

            await conn.ExecuteAsync(
                """
                INSERT INTO kardex_movimientos
                  (tienda_id, article_id, user_id, tipo_movimiento, referencia, cantidad, stock_anterior, stock_nuevo, costo_unitario, observacion, fecha)
                VALUES
                  (@tiendaId, @articleId, @userId, 'VENTA', @referencia, @cantidad, @stockAnterior, @stockNuevo, @costoUnitario, @obs, NOW());
                """,
                new
                {
                    tiendaId = actor.TiendaId,
                    articleId = item.Art.Id,
                    userId = actor.Id,
                    referencia = codigoDoc,
                    cantidad = -item.Cantidad,
                    stockAnterior,
                    stockNuevo,
                    costoUnitario = item.Art.Costo,
                    obs = $"Venta a {comprador} ({dto.MetodoPago})"
                }, tx);
        }

        await tx.CommitAsync();

        var creada = await ObtenerVentaAsync(conn, actor.TiendaId, ventaId);
        return UserOpResult<VentaDto>.Success(creada!);
    }

    public async Task<UserOpResult<VentaDto>> AnularAsync(Actor actor, long id)
    {
        if (actor.Role is not ("superadmin" or "admin" or "gerente"))
            return Fallo<VentaDto>(
                UserOpStatus.Forbidden,
                "Solo un administrador o gerente puede anular ventas.");

        using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync();
        using var tx = await conn.BeginTransactionAsync();

        var cabecera = await conn.QueryFirstOrDefaultAsync<(long Id, string Estado, string CodigoDocumento, string MetodoPago, decimal Total, long? ClientId)>(
            "SELECT id AS Id, estado AS Estado, codigo_documento AS CodigoDocumento, metodo_pago AS MetodoPago, total AS Total, client_id AS ClientId FROM compra_ventas WHERE id = @id AND tienda_id = @tiendaId AND tipo = 'VENTA' FOR UPDATE;",
            new { id, tiendaId = actor.TiendaId }, tx);

        if (cabecera.Id == 0)
            return Fallo<VentaDto>(UserOpStatus.NotFound, "Venta no encontrada.");

        if (string.Equals(cabecera.Estado, "ANULADA", StringComparison.OrdinalIgnoreCase))
            return Fallo<VentaDto>(UserOpStatus.Conflict, "Esta venta ya fue anulada previamente.");

        if (cabecera.MetodoPago == "Credito" && cabecera.ClientId.HasValue)
        {
            await conn.ExecuteAsync(
                "UPDATE clients SET saldo_pendiente = GREATEST(0, saldo_pendiente - @total), updated_at = NOW() WHERE id = @cid;",
                new { total = cabecera.Total, cid = cabecera.ClientId.Value }, tx);
        }

        var detalles = (await conn.QueryAsync<(long ProductoId, int Cantidad)>(
            "SELECT producto_id AS ProductoId, cantidad AS Cantidad FROM compra_venta_detalles WHERE compra_venta_id = @id ORDER BY producto_id;",
            new { id }, tx)).ToList();

        foreach (var item in detalles)
        {
            var art = await conn.QueryFirstAsync<(int Existencia, decimal Costo)>(
                "SELECT existencia AS Existencia, costo AS Costo FROM articles WHERE id = @pid FOR UPDATE;",
                new { pid = item.ProductoId }, tx);

            int stockNuevo = art.Existencia + item.Cantidad;

            await conn.ExecuteAsync(
                "UPDATE articles SET existencia = @stockNuevo, updated_at = NOW() WHERE id = @pid;",
                new { stockNuevo, pid = item.ProductoId }, tx);

            await conn.ExecuteAsync(
                """
                INSERT INTO kardex_movimientos
                  (tienda_id, article_id, user_id, tipo_movimiento, referencia, cantidad, stock_anterior, stock_nuevo, costo_unitario, observacion, fecha)
                VALUES
                  (@tiendaId, @articleId, @userId, 'ANULACION_VENTA', @referencia, @cantidad, @stockAnterior, @stockNuevo, @costoUnitario, 'Anulación de venta', NOW());
                """,
                new
                {
                    tiendaId = actor.TiendaId,
                    articleId = item.ProductoId,
                    userId = actor.Id,
                    referencia = cabecera.CodigoDocumento,
                    cantidad = item.Cantidad,
                    stockAnterior = art.Existencia,
                    stockNuevo,
                    costoUnitario = art.Costo
                }, tx);
        }

        await conn.ExecuteAsync(
            "UPDATE compra_ventas SET estado = 'ANULADA', updated_at = NOW() WHERE id = @id;",
            new { id }, tx);

        await tx.CommitAsync();

        var anulada = await ObtenerVentaAsync(conn, actor.TiendaId, id);
        return UserOpResult<VentaDto>.Success(anulada!);
    }
}
