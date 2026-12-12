using System.ComponentModel.DataAnnotations;

namespace SistemaVentas.Api.DTOs;

public class UserPasswordDto
{
    [Required, StringLength(100, MinimumLength = 8)]
    public string Password { get; set; } = "";
}
