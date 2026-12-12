using Dapper;
using MySqlConnector;
using SistemaVentas.Api.DTOs;

namespace SistemaVentas.Api.Services;

public class ArticleService : IArticleService
{
    private readonly string _connectionString;

    private const string SelectColumns = """
        id, codigo, producto, rubro, marca, u_medida, expira,
        costo, precio, existencia, stock_minimo, c_mayorista, p_mayorista, ve
        """;

    public ArticleService(IConfiguration config)
    {
        _connectionString = config.GetConnectionString("Default")
            ?? throw new InvalidOperationException("No existe la cadena de conexión Default.");
    }

    public async Task<IEnumerable<ArticleDto>> GetAllAsync(
        long tiendaId, string? buscar = null, string? rubro = null)
    {
        const string sql = $"""
            SELECT {SelectColumns}
            FROM articles
            WHERE tienda_id = @tiendaId
              AND (@buscar IS NULL
                   OR codigo LIKE CONCAT('%', @buscar, '%')
                   OR producto LIKE CONCAT('%', @buscar, '%'))
              AND (@rubro IS NULL OR rubro = @rubro)
            ORDER BY producto;
            """;

        using var conn = new MySqlConnection(_connectionString);
        return await conn.QueryAsync<ArticleDto>(sql, new { tiendaId, buscar, rubro });
    }

    public async Task<ArticleDto?> GetByIdAsync(long tiendaId, long id)
    {
        const string sql = $"""
            SELECT {SelectColumns}
            FROM articles
            WHERE id = @id AND tienda_id = @tiendaId;
            """;

        using var conn = new MySqlConnection(_connectionString);
        return await conn.QueryFirstOrDefaultAsync<ArticleDto>(sql, new { tiendaId, id });
    }

    public async Task<long> CreateAsync(long tiendaId, ArticleCreateDto dto)
    {
        const string sql = """
            INSERT INTO articles
              (tienda_id, codigo, producto, rubro, marca, u_medida, expira,
               costo, precio, existencia, stock_minimo, c_mayorista, p_mayorista, ve,
               created_at, updated_at)
            VALUES
              (@TiendaId, @Codigo, @Producto, @Rubro, @Marca, @UMedida, @Expira,
               @Costo, @Precio, @Existencia, @StockMinimo, @CMayorista, @PMayorista, @Ve,
               NOW(), NOW());
            SELECT LAST_INSERT_ID();
            """;

        using var conn = new MySqlConnection(_connectionString);
        return await conn.ExecuteScalarAsync<long>(sql, new
        {
            TiendaId = tiendaId,
            dto.Codigo, dto.Producto, dto.Rubro, dto.Marca, dto.UMedida,
            dto.Expira, dto.Costo, dto.Precio, dto.Existencia,
            dto.CMayorista, dto.PMayorista, dto.Ve
        });
    }

    public async Task<bool> UpdateAsync(long tiendaId, long id, ArticleUpdateDto dto)
    {
        const string sql = """
            UPDATE articles
            SET codigo = @Codigo,
                producto = @Producto,
                rubro = @Rubro,
                marca = @Marca,
                u_medida = @UMedida,
                expira = @Expira,
                costo = @Costo,
                precio = @Precio,
                existencia = @Existencia, stock_minimo = @StockMinimo,
                c_mayorista = @CMayorista,
                p_mayorista = @PMayorista,
                ve = @Ve,
                updated_at = NOW()
            WHERE id = @Id AND tienda_id = @TiendaId;
            """;

        using var conn = new MySqlConnection(_connectionString);
        int filas = await conn.ExecuteAsync(sql, new
        {
            Id = id,
            TiendaId = tiendaId,
            dto.Codigo, dto.Producto, dto.Rubro, dto.Marca, dto.UMedida,
            dto.Expira, dto.Costo, dto.Precio, dto.Existencia,
            dto.CMayorista, dto.PMayorista, dto.Ve
        });
        return filas > 0;
    }

    public async Task<bool> DeleteAsync(long tiendaId, long id)
    {
        using var conn = new MySqlConnection(_connectionString);
        int filas = await conn.ExecuteAsync(
            "DELETE FROM articles WHERE id = @id AND tienda_id = @tiendaId;",
            new { id, tiendaId });
        return filas > 0;
    }
}
