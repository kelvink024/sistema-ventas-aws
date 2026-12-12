import { useEffect, useState } from 'react'
import {
  createCliente,
  getAbonosCliente,
  getClientes,
  registrarAbonoCliente,
  updateCliente
} from '../api/clientesApi'
import { mensajeApi } from '../api/errores'
import { useToasts } from '../hooks/useToasts'
import Modal from '../components/Modal'
import ToastContainer from '../components/ToastContainer'

const CLIENTE_INICIAL = {
  nombre: '',
  cedula: '',
  telefono: '',
  direccion: '',
  limiteCredito: '0',
  activo: true
}

function Clientes() {
  const { toasts, mostrar } = useToasts()
  const [clientes, setClientes] = useState([])
  const [cargando, setCargando] = useState(true)
  const [busqueda, setBusqueda] = useState('')
  const [soloConSaldo, setSoloConSaldo] = useState(false)

  const [modalCliente, setModalCliente] = useState(false)
  const [editando, setEditando] = useState(null)
  const [form, setForm] = useState(CLIENTE_INICIAL)

  const [clienteAbono, setClienteAbono] = useState(null)
  const [abonosHist, setAbonosHist] = useState([])
  const [abonoForm, setAbonoForm] = useState({ monto: '', metodoPago: 'Efectivo', nota: '' })
  const [guardando, setGuardando] = useState(false)

  async function cargar() {
    try {
      setCargando(true)
      setClientes(await getClientes())
    } catch (err) {
      if (err.response?.status !== 401) {
        mostrar('error', mensajeApi(err, 'No fue posible cargar los clientes.'))
      }
    } finally {
      setCargando(false)
    }
  }

  useEffect(() => {
    cargar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function abrirCrear() {
    setEditando(null)
    setForm(CLIENTE_INICIAL)
    setModalCliente(true)
  }

  function abrirEditar(c) {
    setEditando(c)
    setForm({
      nombre: c.nombre || '',
      cedula: c.cedula || '',
      telefono: c.telefono || '',
      direccion: c.direccion || '',
      limiteCredito: String(c.limiteCredito ?? 0),
      activo: c.activo !== false
    })
    setModalCliente(true)
  }

  async function handleGuardarCliente(e) {
    e.preventDefault()
    try {
      setGuardando(true)
      const payload = {
        ...form,
        limiteCredito: Number(form.limiteCredito) || 0
      }
      if (editando) {
        await updateCliente(editando.id, payload)
        mostrar('exito', 'Datos del cliente actualizados.')
      } else {
        await createCliente(payload)
        mostrar('exito', 'Cliente registrado correctamente.')
      }
      setModalCliente(false)
      cargar()
    } catch (err) {
      mostrar('error', mensajeApi(err, 'No fue posible guardar el cliente.'))
    } finally {
      setGuardando(false)
    }
  }

  async function abrirModalAbono(c) {
    setClienteAbono(c)
    setAbonoForm({ monto: String(Number(c.saldoPendiente || 0).toFixed(2)), metodoPago: 'Efectivo', nota: '' })
    try {
      setAbonosHist(await getAbonosCliente(c.id))
    } catch {
      setAbonosHist([])
    }
  }

  async function handleRegistrarAbono(e) {
    e.preventDefault()
    if (!clienteAbono) return
    try {
      setGuardando(true)
      await registrarAbonoCliente(clienteAbono.id, {
        monto: Number(abonoForm.monto),
        metodoPago: abonoForm.metodoPago,
        nota: abonoForm.nota
      })
      mostrar('exito', 'Abono registrado y descontado del saldo pendiente.')
      setClienteAbono(null)
      cargar()
    } catch (err) {
      mostrar('error', mensajeApi(err, 'No fue posible registrar el abono.'))
    } finally {
      setGuardando(false)
    }
  }

  const carteraTotal = clientes.reduce((s, c) => s + Number(c.saldoPendiente || 0), 0)
  const conDeuda = clientes.filter((c) => Number(c.saldoPendiente || 0) > 0).length

  const filtrados = clientes.filter((c) => {
    const q = busqueda.toLowerCase()
    const matchTxt =
      c.nombre?.toLowerCase().includes(q) ||
      c.cedula?.toLowerCase().includes(q) ||
      c.telefono?.toLowerCase().includes(q)
    const matchDeuda = !soloConSaldo || Number(c.saldoPendiente || 0) > 0
    return matchTxt && matchDeuda
  })

  return (
    <main className="contenedor">
      <h1>Clientes y Cuentas por Cobrar</h1>
      <p className="subtitulo">
        Gestione el directorio de clientes, límites de crédito y abonos a saldos pendientes en C$.
      </p>

      <section className="resumen" style={{ marginBottom: 14 }}>
        <div className="resumen-item">
          <span>Clientes registrados</span>
          <strong>{clientes.length}</strong>
        </div>
        <div className="resumen-item">
          <span>Clientes con saldo pendiente</span>
          <strong>{conDeuda}</strong>
        </div>
        <div className="resumen-item">
          <span>Cartera total por cobrar</span>
          <strong style={{ color: carteraTotal > 0 ? 'var(--peligro)' : 'var(--exito)' }}>
            C$ {carteraTotal.toFixed(2)}
          </strong>
        </div>
      </section>

      <div className="barra">
        <button type="button" className="btn btn-nuevo" onClick={abrirCrear}>
          + Nuevo cliente
        </button>

        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.84rem', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={soloConSaldo}
            onChange={(e) => setSoloConSaldo(e.target.checked)}
          />
          Solo con saldo pendiente
        </label>

        <input
          type="text"
          className="buscador"
          placeholder="Buscar por nombre, cédula/RUC o teléfono..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
      </div>

      {cargando ? (
        <p className="mensaje">Cargando clientes...</p>
      ) : filtrados.length === 0 ? (
        <p>No hay clientes que coincidan con el filtro.</p>
      ) : (
        <table className="tabla">
          <thead>
            <tr>
              <th>Cliente</th>
              <th>Cédula / RUC</th>
              <th>Teléfono</th>
              <th>Límite crédito</th>
              <th>Saldo pendiente</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {filtrados.map((c) => {
              const deuda = Number(c.saldoPendiente || 0)
              return (
                <tr key={c.id}>
                  <td><strong>{c.nombre}</strong></td>
                  <td>{c.cedula || '—'}</td>
                  <td>{c.telefono || '—'}</td>
                  <td>C$ {Number(c.limiteCredito || 0).toFixed(2)}</td>
                  <td>
                    <strong style={{ color: deuda > 0 ? 'var(--peligro)' : 'var(--texto-suave)' }}>
                      C$ {deuda.toFixed(2)}
                    </strong>
                  </td>
                  <td>
                    <span className={`badge ${c.activo ? 'badge-activo' : 'badge-inactivo'}`}>
                      {c.activo ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td className="celda-acciones">
                    {deuda > 0 && (
                      <button type="button" className="btn-ok-sm" onClick={() => abrirModalAbono(c)}>
                        Abonar
                      </button>
                    )}
                    <button type="button" className="btn-editar-sm" onClick={() => abrirEditar(c)}>
                      Editar
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}

      {modalCliente && (
        <Modal
          titulo={editando ? `Editar cliente #${editando.id}` : 'Nuevo cliente'}
          onCerrar={() => !guardando && setModalCliente(false)}
          bloqueado={guardando}
        >
          <form className="form-producto" onSubmit={handleGuardarCliente}>
            <div className="campo">
              <label>Nombre completo / Razón social *</label>
              <input
                value={form.nombre}
                onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                required
              />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div className="campo">
                <label>Cédula / RUC</label>
                <input
                  value={form.cedula}
                  onChange={(e) => setForm({ ...form, cedula: e.target.value })}
                />
              </div>
              <div className="campo">
                <label>Teléfono / WhatsApp</label>
                <input
                  value={form.telefono}
                  onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                />
              </div>
            </div>
            <div className="campo">
              <label>Dirección</label>
              <input
                value={form.direccion}
                onChange={(e) => setForm({ ...form, direccion: e.target.value })}
              />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div className="campo">
                <label>Límite de crédito (C$) (0 = sin tope)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.limiteCredito}
                  onChange={(e) => setForm({ ...form, limiteCredito: e.target.value })}
                />
              </div>
              <div className="campo">
                <label>Estado</label>
                <select
                  value={form.activo ? '1' : '0'}
                  onChange={(e) => setForm({ ...form, activo: e.target.value === '1' })}
                >
                  <option value="1">Activo</option>
                  <option value="0">Inactivo</option>
                </select>
              </div>
            </div>
            <div className="acciones-form">
              <button type="submit" className="btn" disabled={guardando}>
                {guardando ? 'Guardando...' : 'Guardar cliente'}
              </button>
              <button type="button" className="btn-secundario" onClick={() => setModalCliente(false)}>
                Cancelar
              </button>
            </div>
          </form>
        </Modal>
      )}

      {clienteAbono && (
        <Modal
          titulo={`Registrar abono · ${clienteAbono.nombre}`}
          onCerrar={() => !guardando && setClienteAbono(null)}
          bloqueado={guardando}
        >
          <form className="form-producto" onSubmit={handleRegistrarAbono}>
            <div style={{ padding: 10, borderRadius: 8, background: 'var(--superficie-alt)', border: '1px solid var(--borde)' }}>
              <strong>Saldo pendiente actual:</strong>{' '}
              <span style={{ color: 'var(--peligro)', fontWeight: 700 }}>
                C$ {Number(clienteAbono.saldoPendiente).toFixed(2)}
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div className="campo">
                <label>Monto del abono (C$) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={Number(clienteAbono.saldoPendiente)}
                  value={abonoForm.monto}
                  onChange={(e) => setAbonoForm({ ...abonoForm, monto: e.target.value })}
                  required
                />
              </div>
              <div className="campo">
                <label>Método de pago</label>
                <select
                  value={abonoForm.metodoPago}
                  onChange={(e) => setAbonoForm({ ...abonoForm, metodoPago: e.target.value })}
                >
                  <option value="Efectivo">Efectivo</option>
                  <option value="Transferencia">Transferencia</option>
                  <option value="Tarjeta">Tarjeta</option>
                </select>
              </div>
            </div>
            <div className="campo">
              <label>Nota / Referencia (opcional)</label>
              <input
                value={abonoForm.nota}
                onChange={(e) => setAbonoForm({ ...abonoForm, nota: e.target.value })}
                placeholder="Ej. Abono parcial quincena"
              />
            </div>

            {abonosHist.length > 0 && (
              <div style={{ maxHeight: 150, overflowY: 'auto', fontSize: '0.8rem' }}>
                <strong>Historial reciente de abonos:</strong>
                <ul style={{ paddingLeft: 18, margin: '6px 0' }}>
                  {abonosHist.map((a) => (
                    <li key={a.id}>
                      {new Date(a.fecha).toLocaleDateString('es-NI')} — <strong>C$ {Number(a.monto).toFixed(2)}</strong> ({a.metodoPago}) {a.nota ? `· ${a.nota}` : ''}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="acciones-form">
              <button type="submit" className="btn" disabled={guardando}>
                {guardando ? 'Registrando...' : 'Aplicar abono'}
              </button>
              <button type="button" className="btn-secundario" onClick={() => setClienteAbono(null)}>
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

export default Clientes
