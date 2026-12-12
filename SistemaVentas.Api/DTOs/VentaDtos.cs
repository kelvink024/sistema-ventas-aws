using System.ComponentModel.DataAnnotations;

namespace SistemaVentas.Api.DTOs;

public class VentaItemDto
{
    [Range(1, int.MaxValue)]
    public long ProductoId { get; set; }

    [Range(1, 100000)]
    public int Cantidad { get; set; }
}

public class VentaCreateDto
{
    [Required, MinLength(1), MaxLength(200)]
    public List<VentaItemDto> Items { get; set; } = new();

    public long? ClientId { get; set; }

    [StringLength(255)]
    public string? EntidadNombre { get; set; }

    [Required, RegularExpression("Efectivo|Tarjeta|Transferencia|Credito")]
    public string MetodoPago { get; set; } = "Efectivo";

    [Range(0, 99999999.99)]
    public decimal Descuento { get; set; }
}

public class VentaDetalleDto
{
    public long ProductoId { get; set; }
    public string Codigo { get; set; } = "";
    public string Producto { get; set; } = "";
    public int Cantidad { get; set; }
    public decimal PrecioUnitario { get; set; }
    public decimal Importe { get; set; }
}

public class VentaListDto
{
    public long Id { get; set; }
    public string CodigoDocumento { get; set; } = "";
    public long? ClientId { get; set; }
    public string EntidadNombre { get; set; } = "";
    public decimal Subtotal { get; set; }
    public decimal Descuento { get; set; }
    public decimal Total { get; set; }
    public string MetodoPago { get; set; } = "";
    public string Estado { get; set; } = "COMPLETADA";
    public long UserId { get; set; }
    public string Vendedor { get; set; } = "";
    public DateTime? CreatedAt { get; set; }
}

public class VentaDto : VentaListDto
{
    public List<VentaDetalleDto> Detalles { get; set; } = new();
}
