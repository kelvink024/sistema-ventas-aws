using System.ComponentModel.DataAnnotations;

namespace SistemaVentas.Api.DTOs;

public class TiendaDto
{
    public long Id { get; set; }
    public string Nombre { get; set; } = "";
    public string? Ruc { get; set; }
    public string? Direccion { get; set; }
    public string? Telefono { get; set; }
    public string? MensajePie { get; set; }
    public string? LogoUrl { get; set; }
    public bool Activa { get; set; } = true;
    public int TotalUsuarios { get; set; }
    public int TotalProductos { get; set; }
    public decimal TotalVentas { get; set; }
}

public class TiendaUpdateDto
{
    [Required, StringLength(255)]
    public string Nombre { get; set; } = "";

    [StringLength(50)]
    public string? Ruc { get; set; }

    [StringLength(255)]
    public string? Direccion { get; set; }

    [StringLength(50)]
    public string? Telefono { get; set; }

    [StringLength(255)]
    public string? MensajePie { get; set; }
}

public class TiendaCreateDto : TiendaUpdateDto
{
    public bool CrearAdmin { get; set; }

    [StringLength(255)]
    public string? AdminName { get; set; }

    [StringLength(100)]
    public string? AdminUsername { get; set; }

    [EmailAddress, StringLength(255)]
    public string? AdminEmail { get; set; }

    [StringLength(100)]
    public string? AdminPassword { get; set; }
}

public class TiendaEstadoDto
{
    public bool Activa { get; set; }
}
