using System.ComponentModel.DataAnnotations;

namespace SistemaVentas.Api.DTOs;

public class UserCreateDto
{
    [Required, StringLength(255)]
    public string Name { get; set; } = "";

    [Required, StringLength(100), RegularExpression(@"^[a-zA-Z0-9._-]+$", ErrorMessage = "El usuario solo puede contener letras, números, puntos, guiones o guion bajo.")]
    public string Username { get; set; } = "";

    [EmailAddress, StringLength(255)]
    public string? Email { get; set; }

    [Required, StringLength(100, MinimumLength = 6)]
    public string Password { get; set; } = "";

    [Required, RegularExpression("superadmin|admin|gerente|cliente")]
    public string Role { get; set; } = "cliente";

    public long? TiendaId { get; set; }

    [StringLength(255)]
    public string? NombreTienda { get; set; }

    public bool EsDemo { get; set; } = false;
}
