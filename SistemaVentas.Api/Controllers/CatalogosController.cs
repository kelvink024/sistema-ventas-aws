using Dapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MySqlConnector;

namespace SistemaVentas.Api.Controllers;

public class CatalogoItem
{
    public string Id { get; set; } = "";
    public string Nombre { get; set; } = "";
}

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class CatalogosController : ControllerBase
{
    private readonly string _connectionString;

    public CatalogosController(IConfiguration config)
    {
        _connectionString = config.GetConnectionString("Default")!;
    }

    // Público (Práctica 7)
    [AllowAnonymous]
    [HttpGet("public/rubros")]
    public async Task<IActionResult> RubrosPublicos() => await Distintos("rubro");

    // Protegidos (Práctica 9): requieren token
    [HttpGet("rubros")]
    public async Task<IActionResult> Rubros() => await Distintos("rubro");

    [HttpGet("marcas")]
    public async Task<IActionResult> Marcas() => await Distintos("marca");

    [HttpGet("unidades")]
    public async Task<IActionResult> Unidades() => await Distintos("u_medida");

    // "columna" siempre es una constante de este controlador, nunca un dato del usuario
    private async Task<IActionResult> Distintos(string columna)
    {
        string sql =
            $"SELECT DISTINCT {columna} AS id, {columna} AS nombre " +
            $"FROM articles WHERE {columna} <> '' ORDER BY {columna};";

        using var conn = new MySqlConnection(_connectionString);
        var items = await conn.QueryAsync<CatalogoItem>(sql);
        return Ok(items);
    }
}
