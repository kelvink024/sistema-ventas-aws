import { RUTAS } from '../routes/rutas'
import { Link } from 'react-router-dom'
import { evaluarVencimiento } from '../utils/vencimiento'

function ProductoTabla({ productos, onEliminar, onEditar = null, puedeEditar = true, puedeEliminar = true }) {
  if (productos.length === 0) {
    return <p className="mensaje">No hay productos que coincidan con el filtro.</p>
  }

  const mostrarAcciones = puedeEditar || puedeEliminar

  return (
    <table className="tabla-datos">
      <thead>
        <tr>
          <th>Código</th>
          <th>Producto</th>
          <th>Rubro</th>
          <th>Marca</th>
          <th>Unidad</th>
          <th>Vencimiento</th>
          <th>Precio</th>
          <th>Existencia</th>
          {mostrarAcciones && <th>Acciones</th>}
        </tr>
      </thead>
      <tbody>
        {productos.map((p) => {
          const venc = evaluarVencimiento(p.expira)

          return (
            <tr key={p.id}>
              <td>{p.codigo}</td>
              <td>
                <strong>{p.producto}</strong>
                {Number(p.cMayorista) > 0 && Number(p.pMayorista) > 0 && (
                  <div style={{ fontSize: '0.78rem', color: 'var(--texto-suave)' }}>
                    Mayorista: C$ {Number(p.pMayorista).toFixed(2)} (≥ {p.cMayorista})
                  </div>
                )}
              </td>
              <td>{p.rubro}</td>
              <td>{p.marca}</td>
              <td>{p.uMedida}</td>
              <td>
                {!venc ? (
                  <span style={{ color: 'var(--texto-suave)' }}>—</span>
                ) : venc.estado === 'vencido' ? (
                  <span className="badge badge-inactivo">{venc.etiqueta}</span>
                ) : venc.estado === 'proximo' ? (
                  <span className="badge badge-rol-gerente">{venc.etiqueta}</span>
                ) : (
                  <span>{venc.fechaTexto}</span>
                )}
              </td>
              <td>C$ {Number(p.precio).toFixed(2)}</td>
              <td className={p.existencia === 0 ? 'agotado-texto' : ''}>
                {p.existencia === 0 ? 'Agotado' : p.existencia}
              </td>
              {mostrarAcciones && (
                <td className="celda-acciones">
                  {puedeEditar && (
                    onEditar ? (
                      <button
                        type="button"
                        className="btn-editar-sm"
                        onClick={() => onEditar(p)}
                      >
                        Editar
                      </button>
                    ) : (
                      <Link className="btn-editar-sm" to={`${RUTAS.PRODUCTOS}/mod/${p.id}/editar`}>
                        Editar
                      </Link>
                    )
                  )}
                  {puedeEliminar && (
                    <button
                      type="button"
                      className="btn-danger-sm"
                      onClick={() => onEliminar(p)}
                    >
                      Eliminar
                    </button>
                  )}
                </td>
              )}
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

export default ProductoTabla
