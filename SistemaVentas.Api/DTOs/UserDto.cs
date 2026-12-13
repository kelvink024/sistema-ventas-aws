namespace SistemaVentas.Api.DTOs;

public class UserDto
{
    public long Id { get; set; }
    public string Name { get; set; } = "";
    public string Username { get; set; } = "";
    public string? Email { get; set; }
    public string Role { get; set; } = "";
    public long? TiendaId { get; set; }
    public string? TiendaNombre { get; set; }
    public bool IsActive { get; set; }
    public string Status { get; set; } = "";
    public bool EsDemo { get; set; }
    public DateTime? ExpiraEn { get; set; }
    public long? ManagerId { get; set; }
    public string? ManagerName { get; set; }
    public DateTime? CreatedAt { get; set; }
}
