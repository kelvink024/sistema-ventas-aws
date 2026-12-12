function ProductCard({ producto, puedeEditar, puedeEliminar }) {
  return (
    <article className="product-card">
      <h3>{producto.producto}</h3>
      <p><strong>Código:</strong> {producto.codigo}</p>
      <p><strong>Rubro:</strong> {producto.rubro}</p>
      <p><strong>Marca:</strong> {producto.marca}</p>
      <p><strong>Unidad:</strong> {producto.uMedida}</p>
      <p className="precio">C$ {Number(producto.precio).toFixed(2)}</p>
      <p className={producto.existencia > 0 ? 'stock' : 'stock agotado'}>
        {producto.existencia > 0
          ? `${producto.existencia} en existencia`
          : 'Agotado'}
      </p>

      {(puedeEditar || puedeEliminar) && (
        <div className="acciones">
          {puedeEditar && <button className="btn-editar">Editar</button>}
          {puedeEliminar && <button className="btn-danger">Eliminar</button>}
        </div>
      )}
    </article>
  )
}

export default ProductCard
