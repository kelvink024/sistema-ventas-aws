namespace SistemaVentas.Api.Models;

public class AuthUser
{
    public long Id { get; set; }
    public string Name { get; set; } = "";
    public string Username { get; set; } = "";
    public string? Email { get; set; }
    public string PasswordHash { get; set; } = "";
    public string Role { get; set; } = "";
    public long? TiendaId { get; set; }
    public bool TiendaActiva { get; set; } = true;
    public bool IsActive { get; set; }
    public string Status { get; set; } = "";
    public bool EsDemo { get; set; }
    public DateTime? ExpiraEn { get; set; }
}
