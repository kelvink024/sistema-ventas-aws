import { useEffect, useState } from 'react'
import { getProductos } from '../api/productosApi'
import {
  descargarReporteCsv,
  getKardex,
  getRentabilidad,
  registrarAjusteKardex
} from '../api/kardexReportesApi'
import { mensajeApi } from '../api/errores'
import { useToasts } from '../hooks/useToasts'
import Modal from '../components/Modal'
import ToastContainer from '../components/ToastContainer'

function KardexReportes() {
  const { toasts, mostrar } = useToasts()
  const [tab, setTab] = useState('kardex')
  const [movimientos, setMovimientos] = useState([])
  const [rentabilidad, setRentabilidad] = useState([])
  const [productos, setProductos] = useState([])
  const [cargando, setCargando] = useState(true)

  const [filtroTipo, setFiltroTipo] = useState('')
  const [modalAjuste, setModalAjuste] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [ajusteForm, setAjusteForm] = useState({
    articleId: '',
    tipoMovimiento: 'AJUSTE_SALIDA',
    cantidad: '1',
    observacion: ''
  })

  async function cargar() {
    try {
      setCargando(true)
      const [kData, rData, pData] = await Promise.all([
        getKardex(filtroTipo ? { tipo: filtroTipo } : {}),
        getRentabilidad(),
        getProductos()
      ])
      setMovimientos(kData || [])
      setRentabilidad(rData || [])
      setProductos(pData || [])
    } catch (err) {
      if (err.response?.status !== 401) {
        mostrar('error', mensajeApi(err, 'No fue posible cargar Kardex y Reportes.'))
      }
    } finally {
      setCargando(false)
    }
  }

  useEffect(() => {
    cargar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtroTipo])

  async function handleRegistrarAjuste(e) {
    e.preventDefault()
    try {
      setGuardando(true)
      await registrarAjusteKardex({
        articleId: Number(ajusteForm.articleId),
        tipoMovimiento: ajusteForm.tipoMovimiento,
        cantidad: Number(ajusteForm.cantidad),
        observacion: ajusteForm.observacion
      })
      setModalAjuste(false)
      setAjusteForm({ articleId: '', tipoMovimiento: 'AJUSTE_SALIDA', cantidad: '1', observacion: '' })
      mostrar('exito', 'Ajuste de inventario registrado en el Kardex.')
      cargar()
    } catch (err) {
      mostrar('error', mensajeApi(err, 'No fue posible registrar el ajuste.'))
    } finally {
      setGuardando(false)
    }
  }

  async function handleExportar(tipo) {
    try {
      await descargarReporteCsv(tipo)
      mostrar('exito', `Reporte de ${tipo} descargado en formato CSV/Excel.`)
    } catch (err) {
      mostrar('error', mensajeApi(err, 'No fue posible exportar el archivo.'))
    }
  }

  const utilidadTotal = rentabilidad.reduce((s, r) => s + Number(r.utilidadNeta || 0), 0)
  const ingresosTotales = rentabilidad.reduce((s, r) => s + Number(r.ingresoTotal || 0), 0)
  const bajoStockCount = productos.filter((p) => Number(p.existencia) <= Number(p.stockMinimo ?? 5)).length

  return (
    <main className="contenedor">
      <h1>Kardex de Inventario y Reportes</h1>
      <p className="subtitulo">
        Auditoría de entradas y salidas de mercancía, ranking de rentabilidad por producto y exportación a Excel/CSV.
      </p>

      <section className="resumen" style={{ marginBottom: 14 }}>
        <div className="resumen-item">
          <span>Ingresos por productos</span>
          <strong>C$ {ingresosTotales.toFixed(2)}</strong>
        </div>
        <div className="resumen-item">
          <span>Utilidad bruta acumulada</span>
          <strong style={{ color: 'var(--exito)' }}>C$ {utilidadTotal.toFixed(2)}</strong>
        </div>
        <div className="resumen-item">
          <span>Productos en stock mínimo</span>
          <strong style={{ color: bajoStockCount > 0 ? 'var(--peligro)' : 'var(--exito)' }}>
            {bajoStockCount}
          </strong>
        </div>
      </section>

      <div className="barra">
        <button
          type="button"
          className={tab === 'kardex' ? 'btn' : 'btn-secundario'}
          onClick={() => setTab('kardex')}
        >
          Kardex de movimientos
        </button>
        <button
          type="button"
          className={tab === 'rentabilidad' ? 'btn' : 'btn-secundario'}
          onClick={() => setTab('rentabilidad')}
        >
          Ranking de rentabilidad
        </button>

        {tab === 'kardex' && (
          <>
            <button type="button" className="btn btn-nuevo" onClick={() => setModalAjuste(true)}>
              + Ajuste manual
            </button>
            <select
              className="selector"
              value={filtroTipo}
              onChange={(e) => setFiltroTipo(e.target.value)}
            >
              <option value="">Todos los movimientos</option>
              <option value="VENTA">Ventas</option>
              <option value="COMPRA">Compras</option>
              <option value="ANULACION_VENTA">Anulación de venta</option>
              <option value="AJUSTE_ENTRADA">Ajuste entrada</option>
              <option value="AJUSTE_SALIDA">Ajuste salida / Merma</option>
            </select>
          </>
        )}

        <button type="button" className="btn-secundario" onClick={() => handleExportar('ventas')}>
          CSV Ventas
        </button>
        <button type="button" className="btn-secundario" onClick={() => handleExportar('inventario')}>
          CSV Inventario
        </button>
        <button type="button" className="btn-secundario" onClick={() => handleExportar('kardex')}>
          CSV Kardex
        </button>
      </div>

      {cargando ? (
        <p className="mensaje">Cargando información...</p>
      ) : tab === 'kardex' ? (
        movimientos.length === 0 ? (
          <p>No hay movimientos registrados en el Kardex todavía.</p>
        ) : (
          <table className="tabla">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Código</th>
                <th>Producto</th>
                <th>Movimiento</th>
                <th>Referencia</th>
                <th>Cant.</th>
                <th>Anterior</th>
                <th>Nuevo</th>
                <th>Usuario</th>
                <th>Observación</th>
              </tr>
            </thead>
            <tbody>
              {movimientos.map((m) => (
                <tr key={m.id}>
                  <td>{new Date(m.fecha).toLocaleString('es-NI')}</td>
                  <td>{m.codigo}</td>
                  <td><strong>{m.producto}</strong></td>
                  <td>
                    <span className={`badge ${m.cantidad > 0 ? 'badge-activo' : 'badge-inactivo'}`}>
                      {m.tipoMovimiento}
                    </span>
                  </td>
                  <td>{m.referencia || '—'}</td>
                  <td>
                    <strong style={{ color: m.cantidad > 0 ? 'var(--exito)' : 'var(--peligro)' }}>
                      {m.cantidad > 0 ? `+${m.cantidad}` : m.cantidad}
                    </strong>
                  </td>
                  <td>{m.stockAnterior}</td>
                  <td><strong>{m.stockNuevo}</strong></td>
                  <td>{m.usuario}</td>
                  <td>{m.observacion || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )
      ) : (
        <table className="tabla">
          <thead>
            <tr>
              <th>Código</th>
              <th>Producto</th>
              <th>Stock / Mín.</th>
              <th>Unid. vendidas</th>
              <th>Ingresos</th>
              <th>Costo</th>
              <th>Utilidad neta</th>
              <th>Margen</th>
            </tr>
          </thead>
          <tbody>
            {rentabilidad.map((r) => {
              const bajo = Number(r.existencia) <= Number(r.stockMinimo)
              return (
                <tr key={r.id}>
                  <td>{r.codigo}</td>
                  <td><strong>{r.producto}</strong></td>
                  <td>
                    <span style={{ color: bajo ? 'var(--peligro)' : 'inherit', fontWeight: bajo ? 700 : 400 }}>
                      {r.existencia} / {r.stockMinimo}
                    </span>
                  </td>
                  <td>{r.unidadesVendidas}</td>
                  <td>C$ {Number(r.ingresoTotal).toFixed(2)}</td>
                  <td>C$ {Number(r.costoTotal).toFixed(2)}</td>
                  <td>
                    <strong style={{ color: Number(r.utilidadNeta) >= 0 ? 'var(--exito)' : 'var(--peligro)' }}>
                      C$ {Number(r.utilidadNeta).toFixed(2)}
                    </strong>
                  </td>
                  <td>{Number(r.margenPorcentaje).toFixed(1)}%</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}

      {modalAjuste && (
        <Modal
          titulo="Ajuste manual de inventario"
          onCerrar={() => !guardando && setModalAjuste(false)}
          bloqueado={guardando}
        >
          <form className="form-producto" onSubmit={handleRegistrarAjuste}>
            <div className="campo">
              <label>Producto *</label>
              <select
                value={ajusteForm.articleId}
                onChange={(e) => setAjusteForm({ ...ajusteForm, articleId: e.target.value })}
                required
              >
                <option value="">Seleccione un producto...</option>
                {productos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.codigo} — {p.producto} (Stock: {p.existencia})
                  </option>
                ))}
              </select>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div className="campo">
                <label>Tipo de ajuste</label>
                <select
                  value={ajusteForm.tipoMovimiento}
                  onChange={(e) => setAjusteForm({ ...ajusteForm, tipoMovimiento: e.target.value })}
                >
                  <option value="AJUSTE_SALIDA">Salida / Merma / Daño (-)</option>
                  <option value="AJUSTE_ENTRADA">Entrada / Conteo físico (+)</option>
                </select>
              </div>
              <div className="campo">
                <label>Cantidad *</label>
                <input
                  type="number"
                  min="1"
                  value={ajusteForm.cantidad}
                  onChange={(e) => setAjusteForm({ ...ajusteForm, cantidad: e.target.value })}
                  required
                />
              </div>
            </div>
            <div className="campo">
              <label>Motivo / Observación *</label>
              <input
                value={ajusteForm.observacion}
                onChange={(e) => setAjusteForm({ ...ajusteForm, observacion: e.target.value })}
                placeholder="Ej. Producto dañado en bodega o ajuste de inventario físico"
                required
              />
            </div>
            <div className="acciones-form">
              <button type="submit" className="btn" disabled={guardando}>
                {guardando ? 'Guardando...' : 'Registrar ajuste'}
              </button>
              <button type="button" className="btn-secundario" onClick={() => setModalAjuste(false)}>
                Cancelar
              </button>
            </div>
          </form>
        </Modal>
      )}

      <ToastContainer toasts={toasts} />
    </main>
  )
}

export default KardexReportes
