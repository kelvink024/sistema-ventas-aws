import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { getProductos } from '../api/productosApi'
import { getVentaById, getVentas } from '../api/ventasApi'
import { useToasts } from '../hooks/useToasts'
import { evaluarVencimiento } from '../utils/vencimiento'
import ComprobanteVentaModal from '../components/ComprobanteVentaModal'
import Mensaje from '../components/Mensaje'
import ToastContainer from '../components/ToastContainer'

const PERMISOS = {
  admin: [
    'Registrar ventas en caja y aplicar descuentos',
    'Consultar todas las ventas y emitir comprobantes',
    'Crear, editar y eliminar productos del inventario',
    'Gestionar usuarios y roles del sistema'
  ],
  gerente: [
    'Registrar ventas en caja y aplicar descuentos',
    'Consultar todas las ventas y emitir comprobantes',
    'Crear y editar productos del inventario',
    'Registrar y administrar vendedores (clientes)'
  ],
  cliente: [
    'Registrar ventas en caja (sin descuento)',
    'Consultar sus propias ventas y comprobantes'
  ]
}

function esMismoDia(fechaIso, referencia) {
  if (!fechaIso) return false
  const f = new Date(fechaIso)
  if (Number.isNaN(f.getTime())) return false
  return (
    f.getFullYear() === referencia.getFullYear() &&
    f.getMonth() === referencia.getMonth() &&
    f.getDate() === referencia.getDate()
  )
}

function formatearHoraCorta(valor) {
  if (!valor) return ''
  const f = new Date(valor)
  if (Number.isNaN(f.getTime())) return String(valor)
  return f.toLocaleString('es-NI', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
}

function Dashboard() {
  const { usuario } = useAuth()
  const { toasts, mostrar } = useToasts()

  const [ventas, setVentas] = useState([])
  const [productos, setProductos] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  const [ventaModal, setVentaModal] = useState(null)
  const [cargandoDetalle, setCargandoDetalle] = useState(false)

  const permisos = PERMISOS[usuario?.role] ?? []

  useEffect(() => {
    let activo = true

    async function cargarResumen() {
      try {
        setCargando(true)
        setError('')
        const [listaVentas, listaProductos] = await Promise.all([
          getVentas(),
          getProductos()
        ])
        if (!activo) return
        setVentas(listaVentas)
        setProductos(listaProductos)
      } catch (err) {
        if (activo && err.response?.status !== 401) {
          setError('No fue posible cargar los indicadores del panel principal.')
        }
      } finally {
        if (activo) setCargando(false)
      }
    }

    cargarResumen()
    return () => {
      activo = false
    }
  }, [])

  const metricas = useMemo(() => {
    const hoy = new Date()
    const ventasHoy = ventas.filter((v) => esMismoDia(v.createdAt, hoy))
    const montoHoy = ventasHoy.reduce((acc, v) => acc + Number(v.total || 0), 0)
    const montoTotal = ventas.reduce((acc, v) => acc + Number(v.total || 0), 0)

    const agotados = productos.filter((p) => Number(p.existencia) <= 0)
    const stockBajo = productos
      .filter((p) => Number(p.existencia) <= 5)
      .sort((a, b) => Number(a.existencia) - Number(b.existencia))

    const porVencer = productos
      .map((p) => ({ ...p, venc: evaluarVencimiento(p.expira) }))
      .filter((p) => p.venc && (p.venc.estado === 'vencido' || p.venc.estado === 'proximo'))
      .sort((a, b) => a.venc.dias - b.venc.dias)

    const costoInventario = productos.reduce(
      (acc, p) => acc + Number(p.costo || 0) * Math.max(0, Number(p.existencia || 0)),
      0
    )

    const valorInventario = productos.reduce(
      (acc, p) => acc + Number(p.precio || 0) * Math.max(0, Number(p.existencia || 0)),
      0
    )

    const gananciaInventario = valorInventario - costoInventario
    const margenPromedio =
      costoInventario > 0 ? (gananciaInventario / costoInventario) * 100 : 0

    return {
      cantidadHoy: ventasHoy.length,
      montoHoy,
      cantidadTotal: ventas.length,
      montoTotal,
      agotadosCount: agotados.length,
      stockBajo,
      porVencer,
      totalProductos: productos.length,
      valorInventario,
      gananciaInventario,
      margenPromedio
    }
  }, [ventas, productos])

  async function abrirComprobante(id) {
    try {
      setCargandoDetalle(true)
      setVentaModal(null)
      const detalle = await getVentaById(id)
      setVentaModal(detalle)
    } catch (err) {
      if (err.response?.status !== 401) {
        mostrar('error', 'No fue posible abrir el comprobante.')
      }
    } finally {
      setCargandoDetalle(false)
    }
  }

  return (
    <main className="contenedor">
      <div className="barra">
        <div>
          <h1 style={{ margin: 0 }}>Panel de control</h1>
          <p className="subtitulo" style={{ margin: '4px 0 0' }}>
            Bienvenido, <strong>{usuario?.name}</strong>{' '}
            <span className={`badge badge-rol-${usuario?.role}`} style={{ marginLeft: 6 }}>
              {usuario?.role}
            </span>
          </p>
        </div>

        <div className="dash-accesos">
          <Link to="/ventas/nueva" className="btn btn-nuevo">
            + Nueva venta
          </Link>
          <Link to="/ventas" className="btn-secundario">
            Ver ventas
          </Link>
          <Link to="/productos" className="btn-secundario">
            Inventario
          </Link>
          {(usuario?.role === 'admin' || usuario?.role === 'gerente') && (
            <Link to="/usuarios" className="btn-secundario">
              Usuarios
            </Link>
          )}
        </div>
      </div>

      <Mensaje tipo="error" texto={error} />

      {cargando ? (
        <p className="mensaje">Cargando resumen del sistema...</p>
      ) : (
        <>
          <section className="resumen">
            <div className="resumen-item">
              <span>C$ {metricas.montoHoy.toFixed(2)}</span>
              <small>Vendido hoy ({metricas.cantidadHoy} ventas)</small>
            </div>
            <div className="resumen-item">
              <span>C$ {metricas.montoTotal.toFixed(2)}</span>
              <small>Ingresos acumulados ({metricas.cantidadTotal} ventas)</small>
            </div>
            <div className="resumen-item">
              <span style={{ color: metricas.gananciaInventario >= 0 ? 'var(--exito)' : 'var(--peligro)' }}>
                C$ {metricas.gananciaInventario.toFixed(2)}
              </span>
              <small>
                Ganancia inventario ({metricas.margenPromedio.toFixed(1)}%)
              </small>
            </div>
            <div className="resumen-item">
              <span style={{ color: metricas.stockBajo.length > 0 ? 'var(--peligro)' : 'var(--exito)' }}>
                {metricas.stockBajo.length}
              </span>
              <small>
                Stock bajo ({metricas.agotadosCount} agotados)
              </small>
            </div>
          </section>

          <div className="dash-grid">
            <section className="pos-panel">
              <div className="barra" style={{ marginBottom: 12 }}>
                <h2 style={{ fontSize: '1.1rem' }}>Últimas ventas registradas</h2>
                <Link to="/ventas" className="btn-sec-sm" style={{ textDecoration: 'none' }}>
                  Ver todas
                </Link>
              </div>

              {ventas.length === 0 ? (
                <p className="pos-vacio">Aún no se han registrado ventas.</p>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table className="tabla-datos">
                    <thead>
                      <tr>
                        <th>Documento</th>
                        <th>Comprador</th>
                        <th>Fecha</th>
                        <th className="num">Total</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {ventas.slice(0, 5).map((v) => (
                        <tr key={v.id}>
                          <td>
                            <strong>{v.codigoDocumento}</strong>
                            <div style={{ fontSize: '0.78rem', color: 'var(--texto-suave)' }}>
                              {v.vendedor}
                            </div>
                          </td>
                          <td>{v.entidadNombre}</td>
                          <td>{formatearHoraCorta(v.createdAt)}</td>
                          <td className="num">
                            <strong>C$ {Number(v.total).toFixed(2)}</strong>
                          </td>
                          <td className="num">
                            <button
                              type="button"
                              className="btn-sec-sm"
                              onClick={() => abrirComprobante(v.id)}
                            >
                              Ver
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <div className="dash-lateral">
              <section className="pos-panel">
                <div className="barra" style={{ marginBottom: 12 }}>
                  <h2 style={{ fontSize: '1.1rem' }}>Alertas de stock (≤ 5)</h2>
                  <Link to="/productos" className="btn-sec-sm" style={{ textDecoration: 'none' }}>
                    Ir a catálogo
                  </Link>
                </div>

                {metricas.stockBajo.length === 0 ? (
                  <p style={{ margin: 0, color: 'var(--exito)', fontWeight: 600 }}>
                    Todo el inventario tiene existencias saludables.
                  </p>
                ) : (
                  <ul className="dash-lista-stock">
                    {metricas.stockBajo.slice(0, 5).map((p) => (
                      <li key={p.id}>
                        <div>
                          <strong>{p.producto}</strong>
                          <small>{p.codigo}</small>
                        </div>
                        <span
                          className={`badge ${
                            Number(p.existencia) <= 0 ? 'badge-inactivo' : 'badge-rol-gerente'
                          }`}
                        >
                          {Number(p.existencia) <= 0
                            ? 'Agotado'
                            : `${p.existencia} und.`}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="pos-panel">
                <div className="barra" style={{ marginBottom: 12 }}>
                  <h2 style={{ fontSize: '1.1rem' }}>Alertas de vencimiento</h2>
                  <Link to="/productos" className="btn-sec-sm" style={{ textDecoration: 'none' }}>
                    Revisar
                  </Link>
                </div>

                {metricas.porVencer.length === 0 ? (
                  <p style={{ margin: 0, color: 'var(--exito)', fontWeight: 600 }}>
                    No hay productos vencidos ni próximos a vencer en 30 días.
                  </p>
                ) : (
                  <ul className="dash-lista-stock">
                    {metricas.porVencer.slice(0, 5).map((p) => (
                      <li key={p.id}>
                        <div>
                          <strong>{p.producto}</strong>
                          <small>{p.codigo}</small>
                        </div>
                        <span
                          className={`badge ${
                            p.venc.estado === 'vencido' ? 'badge-inactivo' : 'badge-rol-gerente'
                          }`}
                        >
                          {p.venc.etiqueta}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="pos-panel">
                <h2 style={{ marginTop: 0, fontSize: '1.1rem' }}>
                  Permisos activos de su rol
                </h2>
                <ul className="dash-permisos">
                  {permisos.map((permiso) => (
                    <li key={permiso}>{permiso}</li>
                  ))}
                </ul>
              </section>
            </div>
          </div>
        </>
      )}

      <ComprobanteVentaModal
        venta={ventaModal}
        cargando={cargandoDetalle}
        onCerrar={() => {
          setVentaModal(null)
          setCargandoDetalle(false)
        }}
      />

      <ToastContainer toasts={toasts} />
    </main>
  )
}

export default Dashboard
