import { useEffect, useState } from 'react'
import {
  abrirCaja,
  cerrarCaja,
  getCajaActual,
  getHistorialCaja,
  registrarMovimientoCaja
} from '../api/cajaApi'
import { mensajeApi } from '../api/errores'
import { useToasts } from '../hooks/useToasts'
import Modal from '../components/Modal'
import ToastContainer from '../components/ToastContainer'

function Caja() {
  const { toasts, mostrar } = useToasts()
  const [turno, setTurno] = useState(null)
  const [historial, setHistorial] = useState([])
  const [cargando, setCargando] = useState(true)

  const [montoInicial, setMontoInicial] = useState('0')
  const [modalMov, setModalMov] = useState(false)
  const [modalCierre, setModalCierre] = useState(false)
  const [procesando, setProcesando] = useState(false)

  const [movForm, setMovForm] = useState({ tipo: 'EGRESO', monto: '', concepto: '' })
  const [cierreForm, setCierreForm] = useState({ efectivoContado: '', observaciones: '' })

  async function cargar() {
    try {
      setCargando(true)
      const [actual, hist] = await Promise.all([getCajaActual(), getHistorialCaja()])
      setTurno(actual || null)
      setHistorial(hist || [])
    } catch (err) {
      if (err.response?.status !== 401) {
        mostrar('error', mensajeApi(err, 'No fue posible cargar la información de caja.'))
      }
    } finally {
      setCargando(false)
    }
  }

  useEffect(() => {
    cargar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function handleAbrirCaja(e) {
    e.preventDefault()
    try {
      setProcesando(true)
      const nuevo = await abrirCaja(Number(montoInicial) || 0)
      setTurno(nuevo)
      mostrar('exito', 'Turno de caja abierto correctamente.')
      cargar()
    } catch (err) {
      mostrar('error', mensajeApi(err, 'No fue posible abrir la caja.'))
    } finally {
      setProcesando(false)
    }
  }

  async function handleRegistrarMovimiento(e) {
    e.preventDefault()
    try {
      setProcesando(true)
      const actualizado = await registrarMovimientoCaja({
        tipo: movForm.tipo,
        monto: Number(movForm.monto),
        concepto: movForm.concepto
      })
      setTurno(actualizado)
      setModalMov(false)
      setMovForm({ tipo: 'EGRESO', monto: '', concepto: '' })
      mostrar('exito', 'Movimiento de efectivo registrado.')
    } catch (err) {
      mostrar('error', mensajeApi(err, 'No fue posible registrar el movimiento.'))
    } finally {
      setProcesando(false)
    }
  }

  async function handleCerrarCaja(e) {
    e.preventDefault()
    try {
      setProcesando(true)
      const cerrado = await cerrarCaja({
        efectivoContado: Number(cierreForm.efectivoContado),
        observaciones: cierreForm.observaciones
      })
      setModalCierre(false)
      setCierreForm({ efectivoContado: '', observaciones: '' })
      setTurno(null)
      const dif = Number(cerrado.diferencia || 0)
      mostrar(
        dif === 0 ? 'exito' : 'aviso',
        dif === 0
          ? 'Caja cerrada con arqueo exacto (C$ 0.00).'
          : `Caja cerrada con diferencia de C$ ${dif.toFixed(2)}.`
      )
      cargar()
    } catch (err) {
      mostrar('error', mensajeApi(err, 'No fue posible cerrar el turno de caja.'))
    } finally {
      setProcesando(false)
    }
  }

  const contadoNum = Number(cierreForm.efectivoContado || 0)
  const diferenciaPreview = turno ? contadoNum - Number(turno.efectivoEsperado || 0) : 0

  return (
    <main className="contenedor">
      <h1>Control de Caja y Arqueo</h1>
      <p className="subtitulo">
        Apertura de turno, entradas y salidas de efectivo en gaveta y cierre con cuadre automático en C$.
      </p>

      {cargando ? (
        <p className="mensaje">Cargando estado de caja...</p>
      ) : !turno ? (
        <section
          style={{
            background: 'var(--superficie)',
            border: '1px solid var(--borde)',
            borderRadius: 10,
            padding: 16,
            maxWidth: 440,
            marginBottom: 18
          }}
        >
          <h3 style={{ marginTop: 0 }}>Abrir nuevo turno de caja</h3>
          <p style={{ fontSize: '0.84rem', color: 'var(--texto-suave)' }}>
            No hay ningún turno abierto actualmente. Ingrese el fondo inicial en efectivo con el que inicia la gaveta.
          </p>
          <form onSubmit={handleAbrirCaja} className="form-producto">
            <div className="campo">
              <label htmlFor="fondoInicial">Fondo inicial en efectivo (C$)</label>
              <input
                id="fondoInicial"
                type="number"
                step="0.01"
                min="0"
                value={montoInicial}
                onChange={(e) => setMontoInicial(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn" disabled={procesando}>
              {procesando ? 'Abriendo...' : 'Abrir caja'}
            </button>
          </form>
        </section>
      ) : (
        <>
          <div className="barra">
            <span className="badge badge-activo">
              TURNO #{turno.id} ABIERTO · Cajero: {turno.cajero}
            </span>
            <button
              type="button"
              className="btn-secundario"
              onClick={() => setModalMov(true)}
            >
              + Entrada / Salida de efectivo
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setCierreForm({
                  efectivoContado: String(Number(turno.efectivoEsperado || 0).toFixed(2)),
                  observaciones: ''
                })
                setModalCierre(true)
              }}
            >
              Cerrar turno y hacer arqueo
            </button>
          </div>

          <section className="resumen" style={{ marginBottom: 14 }}>
            <div className="resumen-item">
              <span>Fondo inicial</span>
              <strong>C$ {Number(turno.montoInicial).toFixed(2)}</strong>
            </div>
            <div className="resumen-item">
              <span>Ventas en efectivo</span>
              <strong>C$ {Number(turno.ventasEfectivo).toFixed(2)}</strong>
            </div>
            <div className="resumen-item">
              <span>Abonos en efectivo</span>
              <strong>C$ {Number(turno.abonosEfectivo).toFixed(2)}</strong>
            </div>
            <div className="resumen-item">
              <span>Tarjeta / Transferencia</span>
              <strong>C$ {Number(turno.ventasTarjetaTransferencia).toFixed(2)}</strong>
            </div>
            <div className="resumen-item">
              <span>Ventas al crédito</span>
              <strong>C$ {Number(turno.ventasCredito).toFixed(2)}</strong>
            </div>
            <div className="resumen-item">
              <span>Efectivo esperado en gaveta</span>
              <strong style={{ color: 'var(--primario)' }}>
                C$ {Number(turno.efectivoEsperado).toFixed(2)}
              </strong>
            </div>
          </section>

          {turno.movimientos?.length > 0 && (
            <div style={{ marginBottom: 18 }}>
              <h3>Movimientos de efectivo del turno actual</h3>
              <table className="tabla">
                <thead>
                  <tr>
                    <th>Hora</th>
                    <th>Tipo</th>
                    <th>Concepto</th>
                    <th>Monto</th>
                    <th>Registró</th>
                  </tr>
                </thead>
                <tbody>
                  {turno.movimientos.map((m) => (
                    <tr key={m.id}>
                      <td>{new Date(m.fecha).toLocaleTimeString('es-NI', { hour: '2-digit', minute: '2-digit' })}</td>
                      <td>
                        <span className={`badge ${m.tipo === 'INGRESO' ? 'badge-activo' : 'badge-inactivo'}`}>
                          {m.tipo}
                        </span>
                      </td>
                      <td>{m.concepto}</td>
                      <td>
                        {m.tipo === 'INGRESO' ? '+' : '-'} C$ {Number(m.monto).toFixed(2)}
                      </td>
                      <td>{m.usuario}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      <h3>Historial de cortes de caja</h3>
      {historial.length === 0 ? (
        <p>Aún no hay cortes de caja registrados en este negocio.</p>
      ) : (
        <table className="tabla">
          <thead>
            <tr>
              <th>Turno</th>
              <th>Cajero</th>
              <th>Apertura</th>
              <th>Cierre</th>
              <th>Esperado</th>
              <th>Contado</th>
              <th>Diferencia</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            {historial.map((h) => {
              const dif = Number(h.diferencia ?? 0)
              return (
                <tr key={h.id}>
                  <td>#{h.id}</td>
                  <td>{h.cajero}</td>
                  <td>{new Date(h.fechaApertura).toLocaleString('es-NI')}</td>
                  <td>{h.fechaCierre ? new Date(h.fechaCierre).toLocaleString('es-NI') : '—'}</td>
                  <td>C$ {Number(h.efectivoEsperado).toFixed(2)}</td>
                  <td>{h.efectivoContado != null ? `C$ ${Number(h.efectivoContado).toFixed(2)}` : '—'}</td>
                  <td>
                    {h.diferencia != null ? (
                      <strong style={{ color: dif === 0 ? 'var(--exito)' : dif < 0 ? 'var(--peligro)' : 'var(--advertencia)' }}>
                        C$ {dif.toFixed(2)}
                      </strong>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td>
                    <span className={`badge ${h.estado === 'ABIERTA' ? 'badge-activo' : 'badge-inactivo'}`}>
                      {h.estado}
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}

      {modalMov && (
        <Modal titulo="Movimiento rápido de caja" onCerrar={() => !procesando && setModalMov(false)} bloqueado={procesando}>
          <form className="form-producto" onSubmit={handleRegistrarMovimiento}>
            <div className="campo">
              <label>Tipo de movimiento</label>
              <select value={movForm.tipo} onChange={(e) => setMovForm({ ...movForm, tipo: e.target.value })}>
                <option value="EGRESO">Salida de efectivo (Gasto menor / Retiro)</option>
                <option value="INGRESO">Entrada de efectivo (Sencillo / Aporte)</option>
              </select>
            </div>
            <div className="campo">
              <label>Monto (C$) *</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={movForm.monto}
                onChange={(e) => setMovForm({ ...movForm, monto: e.target.value })}
                required
              />
            </div>
            <div className="campo">
              <label>Concepto / Motivo *</label>
              <input
                value={movForm.concepto}
                onChange={(e) => setMovForm({ ...movForm, concepto: e.target.value })}
                placeholder="Ej. Compra de bolsas o pago de agua"
                required
              />
            </div>
            <div className="acciones-form">
              <button type="submit" className="btn" disabled={procesando}>Guardar</button>
              <button type="button" className="btn-secundario" onClick={() => setModalMov(false)}>Cancelar</button>
            </div>
          </form>
        </Modal>
      )}

      {modalCierre && turno && (
        <Modal titulo={`Cierre y Arqueo · Turno #${turno.id}`} onCerrar={() => !procesando && setModalCierre(false)} bloqueado={procesando}>
          <form className="form-producto" onSubmit={handleCerrarCaja}>
            <div style={{ padding: 10, borderRadius: 8, background: 'var(--superficie-alt)', border: '1px solid var(--borde)' }}>
              <div><strong>Efectivo esperado en gaveta:</strong> C$ {Number(turno.efectivoEsperado).toFixed(2)}</div>
              <div style={{ marginTop: 4 }}>
                <strong>Diferencia proyectada:</strong>{' '}
                <span style={{ color: diferenciaPreview === 0 ? 'var(--exito)' : 'var(--peligro)', fontWeight: 700 }}>
                  C$ {diferenciaPreview.toFixed(2)}
                </span>
              </div>
            </div>
            <div className="campo">
              <label>Efectivo físico contado en gaveta (C$) *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={cierreForm.efectivoContado}
                onChange={(e) => setCierreForm({ ...cierreForm, efectivoContado: e.target.value })}
                autoFocus
                required
              />
            </div>
            <div className="campo">
              <label>Observaciones del cierre (opcional)</label>
              <input
                value={cierreForm.observaciones}
                onChange={(e) => setCierreForm({ ...cierreForm, observaciones: e.target.value })}
                placeholder="Ej. Cuadre sin novedad"
              />
            </div>
            <div className="acciones-form">
              <button type="submit" className="btn" disabled={procesando}>
                {procesando ? 'Cerrando...' : 'Confirmar cierre de caja'}
              </button>
              <button type="button" className="btn-secundario" onClick={() => setModalCierre(false)}>Cancelar</button>
            </div>
          </form>
        </Modal>
      )}

      <ToastContainer toasts={toasts} />
    </main>
  )
}

export default Caja
