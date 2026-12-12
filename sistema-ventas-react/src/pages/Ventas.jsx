import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { anularVenta, getVentaById, getVentas } from '../api/ventasApi'
import { mensajeApi } from '../api/errores'
import { useAuth } from '../auth/useAuth'
import { useToasts } from '../hooks/useToasts'
import ComprobanteVentaModal from '../components/ComprobanteVentaModal'
import Mensaje from '../components/Mensaje'
import ToastContainer from '../components/ToastContainer'

function formatearFecha(valor) {
  if (!valor) return ''
  const fecha = new Date(valor)
  if (Number.isNaN(fecha.getTime())) return String(valor)
  return fecha.toLocaleString('es-NI', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
}

function fechaHoyLocal() {
  const hoy = new Date()
  const y = hoy.getFullYear()
  const m = String(hoy.getMonth() + 1).padStart(2, '0')
  const d = String(hoy.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function escaparCsv(valor) {
  const texto = String(valor ?? '').replace(/"/g, '""')
  return `"${texto}"`
}

function esAnulada(venta) {
  return String(venta?.estado || '').toUpperCase() === 'ANULADA'
}

function Ventas() {
  const { usuario } = useAuth()
  const { toasts, mostrar } = useToasts()

  const [ventas, setVentas] = useState([])
  const [cargando, setCargando] = useState(true)
  const [errorCarga, setErrorCarga] = useState('')
  const [anulandoId, setAnulandoId] = useState(null)

  const [buscar, setBuscar] = useState('')
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')

  const [ventaSeleccionada, setVentaSeleccionada] = useState(null)
  const [cargandoDetalle, setCargandoDetalle] = useState(false)

  const puedeAnular = usuario?.role === 'admin' || usuario?.role === 'gerente'

  async function cargar(filtros = { buscar, desde, hasta }) {
    try {
      setCargando(true)
      setErrorCarga('')
      const lista = await getVentas(filtros)
      setVentas(lista)
    } catch (err) {
      const estado = err.response?.status
      if (estado === 403) {
        setErrorCarga('No tiene permiso para consultar las ventas.')
      } else if (estado !== 401) {
        setErrorCarga(mensajeApi(err, 'No fue posible cargar las ventas.'))
      }
    } finally {
      setCargando(false)
    }
  }

  useEffect(() => {
    cargar({ buscar: '', desde: '', hasta: '' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function aplicarFiltros(e) {
    e.preventDefault()
    cargar({ buscar, desde, hasta })
  }

  function filtrarHoy() {
    const hoy = fechaHoyLocal()
    setDesde(hoy)
    setHasta(hoy)
    cargar({ buscar, desde: hoy, hasta: hoy })
  }

  function limpiarFiltros() {
    setBuscar('')
    setDesde('')
    setHasta('')
    cargar({ buscar: '', desde: '', hasta: '' })
  }

  async function verComprobante(id) {
    try {
      setCargandoDetalle(true)
      setVentaSeleccionada(null)
      const detalle = await getVentaById(id)
      setVentaSeleccionada(detalle)
    } catch (err) {
      const estado = err.response?.status
      if (estado === 404) {
        mostrar('error', 'La venta no existe o no tiene acceso para verla.')
      } else if (estado !== 401) {
        mostrar('error', mensajeApi(err, 'No fue posible cargar el comprobante.'))
      }
    } finally {
      setCargandoDetalle(false)
    }
  }

  async function handleAnular(venta) {
    const confirmar = window.confirm(
      `¿Seguro que desea ANULAR la factura ${venta.codigoDocumento} por C$ ${Number(venta.total).toFixed(2)}?\n\nEsta acción devolverá los productos al inventario.`
    )
    if (!confirmar) return

    try {
      setAnulandoId(venta.id)
      await anularVenta(venta.id)
      setVentas((prev) =>
        prev.map((item) =>
          item.id === venta.id ? { ...item, estado: 'ANULADA' } : item
        )
      )
      if (ventaSeleccionada?.id === venta.id) {
        setVentaSeleccionada((prev) => (prev ? { ...prev, estado: 'ANULADA' } : null))
      }
      mostrar('exito', `Factura ${venta.codigoDocumento} anulada y stock repuesto.`)
    } catch (err) {
      const estado = err.response?.status
      if (estado === 403) {
        mostrar('error', 'No tiene permiso para anular ventas.')
      } else if (estado !== 401) {
        mostrar('error', mensajeApi(err, 'No fue posible anular la venta.'))
      }
    } finally {
      setAnulandoId(null)
    }
  }

  const resumen = useMemo(() => {
    const activas = ventas.filter((v) => !esAnulada(v))
    const anuladasCount = ventas.length - activas.length

    const totalVendido = activas.reduce((acc, v) => acc + Number(v.total || 0), 0)
    const totalDescuentos = activas.reduce(
      (acc, v) => acc + Number(v.descuento || 0),
      0
    )

    let efectivo = 0
    let tarjeta = 0
    let transferencia = 0

    for (const v of activas) {
      const monto = Number(v.total || 0)
      const metodo = String(v.metodoPago || '').toLowerCase()
      if (metodo.includes('efectivo')) efectivo += monto
      else if (metodo.includes('tarjeta')) tarjeta += monto
      else if (metodo.includes('transfer')) transferencia += monto
    }

    const ticketPromedio = activas.length > 0 ? totalVendido / activas.length : 0

    return {
      cantidad: activas.length,
      anuladasCount,
      totalVendido,
      totalDescuentos,
      efectivo,
      tarjeta,
      transferencia,
      ticketPromedio
    }
  }, [ventas])

  function exportarCsv() {
    if (ventas.length === 0) {
      mostrar('error', 'No hay ventas listadas para exportar.')
      return
    }

    const encabezados = [
      'Documento',
      'Fecha',
      'Estado',
      'Comprador',
      'Vendedor',
      'Metodo de Pago',
      'Subtotal (C$)',
      'Descuento (C$)',
      'Total (C$)'
    ]

    const filas = ventas.map((v) => [
      escaparCsv(v.codigoDocumento),
      escaparCsv(formatearFecha(v.createdAt)),
      escaparCsv(esAnulada(v) ? 'ANULADA' : 'COMPLETADA'),
      escaparCsv(v.entidadNombre),
      escaparCsv(v.vendedor),
      escaparCsv(v.metodoPago),
      Number(v.subtotal || 0).toFixed(2),
      Number(v.descuento || 0).toFixed(2),
      Number(v.total || 0).toFixed(2)
    ])

    const activas = ventas.filter((v) => !esAnulada(v))
    filas.push([])
    filas.push([
      escaparCsv('TOTAL VENTAS VALIDAS'),
      '',
      '',
      '',
      '',
      '',
      activas.reduce((s, v) => s + Number(v.subtotal || 0), 0).toFixed(2),
      resumen.totalDescuentos.toFixed(2),
      resumen.totalVendido.toFixed(2)
    ])
    filas.push([escaparCsv('Efectivo (C$)'), resumen.efectivo.toFixed(2)])
    filas.push([escaparCsv('Tarjeta (C$)'), resumen.tarjeta.toFixed(2)])
    filas.push([escaparCsv('Transferencia (C$)'), resumen.transferencia.toFixed(2)])

    const contenido =
      '\uFEFF' +
      [encabezados.map(escaparCsv).join(','), ...filas.map((f) => f.join(','))].join('\n')

    const blob = new Blob([contenido], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const enlace = document.createElement('a')
    const sufijo = desde || hasta ? `${desde || 'inicio'}_a_${hasta || 'hoy'}` : fechaHoyLocal()
    enlace.href = url
    enlace.download = `reporte_ventas_${sufijo}.csv`
    document.body.appendChild(enlace)
    enlace.click()
    document.body.removeChild(enlace)
    URL.revokeObjectURL(url)

    mostrar('exito', `Reporte exportado (${ventas.length} registros).`)
  }

  const esVendedor = usuario?.role === 'cliente'

  return (
    <main className="contenedor">
      <div className="barra">
        <div>
          <h1 style={{ margin: 0 }}>Ventas</h1>
          <p className="subtitulo" style={{ margin: '4px 0 0' }}>
            {esVendedor
              ? 'Historial y corte de caja de sus ventas registradas.'
              : 'Historial general, corte de caja, anulaciones y reportes de ventas.'}
          </p>
        </div>

        <div className="dash-accesos">
          <button
            type="button"
            className="btn-secundario"
            onClick={exportarCsv}
            disabled={cargando || ventas.length === 0}
          >
            Exportar CSV
          </button>
          <Link to="/ventas/nueva" className="btn btn-nuevo">
            + Nueva venta (Caja)
          </Link>
        </div>
      </div>

      <Mensaje tipo="error" texto={errorCarga} />

      <div className="resumen">
        <div className="resumen-item">
          <span>{resumen.cantidad}</span>
          <small>
            Válidas (Prom: C$ {resumen.ticketPromedio.toFixed(2)})
            {resumen.anuladasCount > 0 ? ` · ${resumen.anuladasCount} anuladas` : ''}
          </small>
        </div>
        <div className="resumen-item">
          <span>C$ {resumen.totalVendido.toFixed(2)}</span>
          <small>Total vendido (Desc: C$ {resumen.totalDescuentos.toFixed(2)})</small>
        </div>
        <div className="resumen-item">
          <span style={{ color: 'var(--exito)' }}>C$ {resumen.efectivo.toFixed(2)}</span>
          <small>Corte en Efectivo</small>
        </div>
        <div className="resumen-item">
          <span>C$ {resumen.tarjeta.toFixed(2)}</span>
          <small>Corte en Tarjeta</small>
        </div>
        <div className="resumen-item">
          <span>C$ {resumen.transferencia.toFixed(2)}</span>
          <small>Corte en Transferencia</small>
        </div>
      </div>

      <form className="barra" onSubmit={aplicarFiltros}>
        <input
          type="text"
          className="buscador"
          placeholder="Buscar por código (VT-...) o comprador..."
          value={buscar}
          onChange={(e) => setBuscar(e.target.value)}
        />

        <input
          type="date"
          className="selector"
          value={desde}
          onChange={(e) => setDesde(e.target.value)}
          title="Desde"
        />

        <input
          type="date"
          className="selector"
          value={hasta}
          onChange={(e) => setHasta(e.target.value)}
          title="Hasta"
        />

        <button type="submit" className="btn">
          Filtrar
        </button>

        <button type="button" className="btn-secundario" onClick={filtrarHoy}>
          Hoy (Corte)
        </button>

        {(buscar || desde || hasta) && (
          <button
            type="button"
            className="btn-secundario"
            onClick={limpiarFiltros}
          >
            Limpiar
          </button>
        )}
      </form>

      {cargando ? (
        <p className="mensaje">Cargando ventas...</p>
      ) : ventas.length === 0 ? (
        <p>No se encontraron ventas registradas con los filtros actuales.</p>
      ) : (
        <table className="tabla-datos">
          <thead>
            <tr>
              <th>Documento</th>
              <th>Fecha</th>
              <th>Estado</th>
              <th>Comprador</th>
              <th>Vendedor</th>
              <th>Pago</th>
              <th className="num">Subtotal</th>
              <th className="num">Descuento</th>
              <th className="num">Total</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {ventas.map((v) => {
              const anulada = esAnulada(v)
              return (
                <tr key={v.id} style={anulada ? { opacity: 0.68 } : undefined}>
                  <td>
                    <strong style={anulada ? { textDecoration: 'line-through' } : undefined}>
                      {v.codigoDocumento}
                    </strong>
                  </td>
                  <td>{formatearFecha(v.createdAt)}</td>
                  <td>
                    {anulada ? (
                      <span className="badge badge-inactivo">Anulada</span>
                    ) : (
                      <span className="badge badge-activo">Completada</span>
                    )}
                  </td>
                  <td>{v.entidadNombre}</td>
                  <td>{v.vendedor}</td>
                  <td>{v.metodoPago}</td>
                  <td className="num">C$ {Number(v.subtotal).toFixed(2)}</td>
                  <td className="num">C$ {Number(v.descuento).toFixed(2)}</td>
                  <td className="num">
                    <strong style={anulada ? { textDecoration: 'line-through' } : undefined}>
                      C$ {Number(v.total).toFixed(2)}
                    </strong>
                  </td>
                  <td className="celda-acciones">
                    <button
                      type="button"
                      className="btn-sec-sm"
                      onClick={() => verComprobante(v.id)}
                    >
                      Comprobante
                    </button>
                    {puedeAnular && !anulada && (
                      <button
                        type="button"
                        className="btn-danger-sm"
                        disabled={anulandoId === v.id}
                        onClick={() => handleAnular(v)}
                      >
                        {anulandoId === v.id ? 'Anulando...' : 'Anular'}
                      </button>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}

      <ComprobanteVentaModal
        venta={ventaSeleccionada}
        cargando={cargandoDetalle}
        puedeAnular={puedeAnular}
        anulando={ventaSeleccionada ? anulandoId === ventaSeleccionada.id : false}
        onAnular={handleAnular}
        onCerrar={() => {
          setVentaSeleccionada(null)
          setCargandoDetalle(false)
        }}
      />

      <ToastContainer toasts={toasts} />
    </main>
  )
}

export default Ventas
