using System.ComponentModel.DataAnnotations;

namespace SistemaVentas.Api.DTOs;

public class ArticleCreateDto
{
    [Required, StringLength(255)]
    public string Codigo { get; set; } = "";

    [Required, StringLength(255)]
    public string Producto { get; set; } = "";

    [StringLength(255)]
    public string Rubro { get; set; } = "DEFAULT";

    [StringLength(255)]
    public string Marca { get; set; } = "DEFAULT";

    [StringLength(255)]
    public string UMedida { get; set; } = "DEFAULT";

    public DateTime? Expira { get; set; }

    [Range(0, 99999999.99)]
    public decimal Costo { get; set; }

    [Range(0, 99999999.99)]
    public decimal Precio { get; set; }

    [Range(0, int.MaxValue)]
    public int Existencia { get; set; }

    public int StockMinimo { get; set; } = 5;

    [Range(0, int.MaxValue)]
    public int CMayorista { get; set; }

    [Range(0, 99999999.99)]
    public decimal PMayorista { get; set; }

    [RegularExpression("SI|NO")]
    public string Ve { get; set; } = "NO";
}
