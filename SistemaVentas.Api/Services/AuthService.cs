using System.Security.Claims;
using System.Text;
using Dapper;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using MySqlConnector;
using SistemaVentas.Api.DTOs;
using SistemaVentas.Api.Models;

namespace SistemaVentas.Api.Services;

public class AuthService : IAuthService
{
    private readonly IConfiguration _configuration;
    private readonly string _connectionString;

    public AuthService(IConfiguration configuration)
    {
        _configuration = configuration;
        _connectionString = configuration.GetConnectionString("Default")
            ?? throw new InvalidOperationException("No existe la cadena de conexión Default.");
    }

    public async Task<LoginResponseDto?> LoginAsync(LoginDto dto)
    {
        var user = await FindByUsernameAsync(dto.Username.Trim());

        if (user is null || !user.IsActive ||
            !string.Equals(user.Status, "Activo", StringComparison.OrdinalIgnoreCase))
            return null;

        if (user.EsDemo && user.ExpiraEn.HasValue && user.ExpiraEn.Value <= DateTime.UtcNow)
        {
            await DesactivarDemoExpiradoAsync(user.Id);
            return null;
        }

        if (user.Role != "superadmin" && !user.TiendaActiva)
            return null;

        bool passwordOk;
        try
        {
            passwordOk = BCrypt.Net.BCrypt.Verify(dto.Password, user.PasswordHash);
        }
        catch (Exception)
        {
            return null;
        }

        return passwordOk ? CreateToken(user) : null;
    }

    public async Task<bool> CuentaPendienteAsync(LoginDto dto)
    {
        var user = await FindByUsernameAsync(dto.Username.Trim());

        if (user is null ||
            !string.Equals(user.Status, "Pendiente", StringComparison.OrdinalIgnoreCase))
            return false;

        try
        {
            return BCrypt.Net.BCrypt.Verify(dto.Password, user.PasswordHash);
        }
        catch (Exception)
        {
            return false;
        }
    }

    public async Task<bool> TiendaSuspendidaAsync(LoginDto dto)
    {
        var user = await FindByUsernameAsync(dto.Username.Trim());

        if (user is null || user.Role == "superadmin" || user.TiendaActiva || !user.IsActive)
            return false;

        try
        {
            return BCrypt.Net.BCrypt.Verify(dto.Password, user.PasswordHash);
        }
        catch (Exception)
        {
            return false;
        }
    }

    private async Task DesactivarDemoExpiradoAsync(long userId)
    {
        using var conn = new MySqlConnection(_connectionString);
        await conn.ExecuteAsync(
            "UPDATE users SET is_active = 0, status = 'Inactivo', updated_at = NOW() WHERE id = @userId;",
            new { userId });
    }

    private async Task<AuthUser?> FindByUsernameAsync(string username)
    {
        const string sql = """
            SELECT u.id, u.name, u.username, u.email,
                   u.password AS PasswordHash,
                   u.role,
                   CASE WHEN u.role = 'superadmin' THEN NULL WHEN IFNULL(u.es_demo, 0) = 1 THEN IFNULL((SELECT id FROM tiendas WHERE activa = 1 ORDER BY id ASC LIMIT 1), 1) ELSE IFNULL(u.tienda_id, 1) END AS TiendaId,
                   CASE WHEN u.role = 'superadmin' OR IFNULL(u.es_demo, 0) = 1 THEN 1 ELSE IFNULL(t.activa, 1) END AS TiendaActiva,
                   IFNULL(u.is_active, 0) AS IsActive,
                   IFNULL(u.status, '') AS Status,
                   IFNULL(u.es_demo, 0) AS EsDemo,
                   u.expira_en AS ExpiraEn
            FROM users u
            LEFT JOIN tiendas t ON t.id = u.tienda_id
            WHERE u.username = @username
            LIMIT 1;
            """;

        using var conn = new MySqlConnection(_connectionString);
        return await conn.QueryFirstOrDefaultAsync<AuthUser>(sql, new { username });
    }

    private LoginResponseDto CreateToken(AuthUser user)
    {
        string key = _configuration["Jwt:Key"]
            ?? throw new InvalidOperationException("Jwt:Key no configurado.");
        string issuer = _configuration["Jwt:Issuer"] ?? "SistemaVentas.Api";
        string audience = _configuration["Jwt:Audience"] ?? "SistemaVentas.Client";

        DateTime expires = user.EsDemo && user.ExpiraEn.HasValue
            ? DateTime.SpecifyKind(user.ExpiraEn.Value, DateTimeKind.Utc)
            : DateTime.UtcNow.AddYears(10);

        var claims = new List<Claim>
        {
            new("sub", user.Id.ToString()),
            new("name", user.Name),
            new("username", user.Username),
            new("email", user.Email ?? ""),
            new("role", user.Role),
            new("es_demo", user.EsDemo ? "true" : "false")
        };

        if (user.TiendaId.HasValue)
        {
            claims.Add(new Claim("tienda_id", user.TiendaId.Value.ToString()));
        }

        var descriptor = new SecurityTokenDescriptor
        {
            Subject = new ClaimsIdentity(claims),
            Issuer = issuer,
            Audience = audience,
            Expires = user.EsDemo ? expires : null,
            SigningCredentials = new SigningCredentials(
                new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key)),
                SecurityAlgorithms.HmacSha256)
        };

        string token = new JsonWebTokenHandler().CreateToken(descriptor);

        return new LoginResponseDto
        {
            Token = token,
            ExpiresAt = expires,
            Name = user.Name,
            Username = user.Username,
            Email = user.Email,
            Role = user.Role,
            TiendaId = user.TiendaId,
            EsDemo = user.EsDemo
        };
    }
}
