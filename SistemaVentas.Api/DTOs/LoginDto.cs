using System.ComponentModel.DataAnnotations;

namespace SistemaVentas.Api.DTOs;

public class LoginDto
{
    [Required, StringLength(100)]
    public string Username { get; set; } = "";

    [Required]
    public string Password { get; set; } = "";
}
