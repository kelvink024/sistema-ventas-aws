import { evaluarVencimiento } from '../utils/vencimiento'

function Resumen({ productos }) {
  const totalProductos = productos.length
  const totalUnidades = productos.reduce((s, p) => s + Number(p.existencia || 0), 0)

  const costoInventario = productos.reduce(
    (s, p) => s + Math.max(0, Number(p.existencia || 0)) * Number(p.costo || 0),
    0
  )

  const valorInventario = productos.reduce(
    (s, p) => s + Math.max(0, Number(p.existencia || 0)) * Number(p.precio || 0),
    0
  )

  const gananciaGeneral = valorInventario - costoInventario
  const porcentajePromedio =
    costoInventario > 0 ? (gananciaGeneral / costoInventario) * 100 : 0

  let vencidos = 0
  let porVencer = 0
  for (const p of productos) {
    const v = evaluarVencimiento(p.expira)
    if (v?.estado === 'vencido') vencidos += 1
    else if (v?.estado === 'proximo') porVencer += 1
  }
  const alertasVencimiento = vencidos + porVencer

  return (
    <section className="resumen">
      <div className="resumen-item">
        <span>{totalProductos}</span>
        <small>Productos ({totalUnidades} und.)</small>
      </div>
      <div className="resumen-item">
        <span>C$ {costoInventario.toFixed(2)}</span>
        <small>Costo total inventario</small>
      </div>
      <div className="resumen-item">
        <span>C$ {valorInventario.toFixed(2)}</span>
        <small>Valor de venta inventario</small>
      </div>
      <div className="resumen-item">
        <span style={{ color: gananciaGeneral >= 0 ? 'var(--exito)' : 'var(--peligro)' }}>
          C$ {gananciaGeneral.toFixed(2)}
        </span>
        <small>Ganancia general ({porcentajePromedio.toFixed(1)}%)</small>
      </div>
      <div className="resumen-item">
        <span style={{ color: alertasVencimiento > 0 ? 'var(--peligro)' : 'var(--exito)' }}>
          {alertasVencimiento}
        </span>
        <small>
          {vencidos > 0
            ? `${vencidos} vencidos · ${porVencer} por vencer`
            : `${porVencer} por vencer (≤ 30 d.)`}
        </small>
      </div>
    </section>
  )
}

export default Resumen
