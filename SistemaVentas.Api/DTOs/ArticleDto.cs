namespace SistemaVentas.Api.DTOs;

public class ArticleDto
{
    public long Id { get; set; }
    public string Codigo { get; set; } = "";
    public string Producto { get; set; } = "";
    public string Rubro { get; set; } = "DEFAULT";
    public string Marca { get; set; } = "DEFAULT";
    public string UMedida { get; set; } = "DEFAULT";
    public DateTime? Expira { get; set; }
    public decimal Costo { get; set; }
    public decimal Precio { get; set; }
    public int Existencia { get; set; }
    public int StockMinimo { get; set; } = 5;
    public int CMayorista { get; set; }
    public decimal PMayorista { get; set; }
    public string Ve { get; set; } = "NO";
}
