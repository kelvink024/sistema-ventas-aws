namespace SistemaVentas.Api.DTOs;

public class LoginResponseDto
{
    public string Token { get; set; } = "";
    public DateTime ExpiresAt { get; set; }
    public string Name { get; set; } = "";
    public string Username { get; set; } = "";
    public string? Email { get; set; }
    public string Role { get; set; } = "";
    public long? TiendaId { get; set; }
    public bool EsDemo { get; set; }
}
