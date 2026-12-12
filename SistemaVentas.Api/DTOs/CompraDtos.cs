using System.ComponentModel.DataAnnotations;

namespace SistemaVentas.Api.DTOs;

public class ProveedorDto
{
    public long Id { get; set; }
    public string? Ruc { get; set; }
    public string NombreEmpresa { get; set; } = "";
    public string? ContactoNombre { get; set; }
    public string? Telefono { get; set; }
}

public class ProveedorCreateDto
{
    [StringLength(50)]
    public string? Ruc { get; set; }

    [Required, StringLength(255)]
    public string NombreEmpresa { get; set; } = "";

    [StringLength(255)]
    public string? ContactoNombre { get; set; }

    [StringLength(50)]
    public string? Telefono { get; set; }
}

public class CompraItemCreateDto
{
    [Range(1, long.MaxValue)]
    public long ProductoId { get; set; }

    [Range(1, 100000)]
    public int Cantidad { get; set; }

    [Range(0.01, 99999999.99)]
    public decimal CostoUnitario { get; set; }
}

public class CompraCreateDto
{
    [Required, StringLength(100)]
    public string NumeroFactura { get; set; } = "";

    [Required, StringLength(255)]
    public string Proveedor { get; set; } = "";

    [Required]
    public DateOnly Fecha { get; set; }

    [Required, MinLength(1), MaxLength(200)]
    public List<CompraItemCreateDto> Items { get; set; } = new();
}

public class CompraDetalleDto
{
    public long Id { get; set; }
    public string Codigo { get; set; } = "";
    public string Producto { get; set; } = "";
    public int Cantidad { get; set; }
    public decimal Costo { get; set; }
    public decimal Subtotal { get; set; }
}

public class CompraListDto
{
    public long Id { get; set; }
    public string NumeroFactura { get; set; } = "";
    public string Proveedor { get; set; } = "";
    public DateTime Fecha { get; set; }
    public decimal MontoTotal { get; set; }
    public string? Usuario { get; set; }
    public DateTime? CreatedAt { get; set; }
}

public class CompraDto : CompraListDto
{
    public List<CompraDetalleDto> Detalles { get; set; } = new();
}
