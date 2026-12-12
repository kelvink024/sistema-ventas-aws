import { useEffect, useMemo, useState } from 'react'
import {
  createCompra,
  createProveedor,
  getCompraById,
  getCompras,
  getProveedores
} from '../api/comprasApi'
import { getProductos } from '../api/productosApi'
import { mensajeApi, mensajeValidacion } from '../api/errores'
import { useToasts } from '../hooks/useToasts'
import Mensaje from '../components/Mensaje'
import Modal from '../components/Modal'
import ToastContainer from '../components/ToastContainer'

function fechaHoyLocal() {
  const hoy = new Date()
  const y = hoy.getFullYear()
  const m = String(hoy.getMonth() + 1).padStart(2, '0')
  const d = String(hoy.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function formatearFechaCorta(valor) {
  if (!valor) return ''
  return String(valor).slice(0, 10)
}

function Compras() {
  const { toasts, mostrar } = useToasts()

  const [compras, setCompras] = useState([])
  const [proveedores, setProveedores] = useState([])
  const [productos, setProductos] = useState([])
  const [cargando, setCargando] = useState(true)
  const [errorCarga, setErrorCarga] = useState('')

  const [buscar, setBuscar] = useState('')
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')

  // Modal detalle de compra
  const [compraDetalle, setCompraDetalle] = useState(null)
  const [cargandoDetalle, setCargandoDetalle] = useState(false)

  // Modal nueva compra
  const [modalNueva, setModalNueva] = useState(false)
  const [numeroFactura, setNumeroFactura] = useState('')
  const [proveedorNombre, setProveedorNombre] = useState('')
  const [fechaCompra, setFechaCompra] = useState(fechaHoyLocal())
  const [busquedaProd, setBusquedaProd] = useState('')
  const [itemsCompra, setItemsCompra] = useState([])
  const [guardandoCompra, setGuardandoCompra] = useState(false)
  const [errorModalCompra, setErrorModalCompra] = useState('')

  // Modal nuevo proveedor
  const [modalProv, setModalProv] = useState(false)
  const [provRuc, setProvRuc] = useState('')
  const [provEmpresa, setProvEmpresa] = useState('')
  const [provContacto, setProvContacto] = useState('')
  const [provTelefono, setProvTelefono] = useState('')
  const [guardandoProv, setGuardandoProv] = useState(false)
  const [errorModalProv, setErrorModalProv] = useState('')

  async function cargarTodo(filtros = { buscar, desde, hasta }) {
    try {
      setCargando(true)
      setErrorCarga('')
      const [listaCompras, listaProvs, listaProds] = await Promise.all([
        getCompras(filtros),
        getProveedores(),
        getProductos()
      ])
      setCompras(listaCompras)
      setProveedores(listaProvs)
      setProductos(listaProds)
    } catch (err) {
      if (err.response?.status !== 401) {
        setErrorCarga(mensajeApi(err, 'No fue posible cargar el módulo de compras.'))
      }
    } finally {
      setCargando(false)
    }
  }

  useEffect(() => {
    cargarTodo({ buscar: '', desde: '', hasta: '' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function aplicarFiltros(e) {
    e.preventDefault()
    cargarTodo({ buscar, desde, hasta })
  }

  function limpiarFiltros() {
    setBuscar('')
    setDesde('')
    setHasta('')
    cargarTodo({ buscar: '', desde: '', hasta: '' })
  }

  async function verDetalle(id) {
    try {
      setCargandoDetalle(true)
      setCompraDetalle(null)
      const data = await getCompraById(id)
      setCompraDetalle(data)
    } catch (err) {
      if (err.response?.status !== 401) {
        mostrar('error', mensajeApi(err, 'No fue posible cargar el detalle de la compra.'))
      }
    } finally {
      setCargandoDetalle(false)
    }
  }

  function abrirNuevaCompra() {
    setErrorModalCompra('')
    setNumeroFactura('')
    setProveedorNombre(proveedores[0]?.nombreEmpresa ?? '')
    setFechaCompra(fechaHoyLocal())
    setBusquedaProd('')
    setItemsCompra([])
    setModalNueva(true)
  }

  function agregarProductoACompra(prod) {
    setItemsCompra((prev) => {
      const existe = prev.find((i) => i.productoId === prod.id)
      if (existe) {
        return prev.map((i) =>
          i.productoId === prod.id ? { ...i, cantidad: i.cantidad + 1 } : i
        )
      }
      return [
        ...prev,
        {
          productoId: prod.id,
          codigo: prod.codigo,
          producto: prod.producto,
          existenciaActual: Number(prod.existencia || 0),
          cantidad: 1,
          costoUnitario: Number(prod.costo || 0) > 0 ? Number(prod.costo) : 1
        }
      ]
    })
  }

  function actualizarLineaCompra(productoId, campo, valor) {
    const num = Number(valor)
    setItemsCompra((prev) =>
      prev.map((i) =>
        i.productoId === productoId
          ? { ...i, [campo]: Number.isNaN(num) || num < 0 ? 0 : num }
          : i
      )
    )
  }

  function quitarLineaCompra(productoId) {
    setItemsCompra((prev) => prev.filter((i) => i.productoId !== productoId))
  }

  const totalNuevaCompra = useMemo(
    () =>
      itemsCompra.reduce(
        (acc, i) => acc + Number(i.cantidad || 0) * Number(i.costoUnitario || 0),
        0
      ),
    [itemsCompra]
  )

  async function guardarCompra(e) {
    e.preventDefault()
    if (!numeroFactura.trim() || !proveedorNombre.trim()) {
      setErrorModalCompra('Complete el número de factura y el proveedor.')
      return
    }
    if (itemsCompra.length === 0) {
      setErrorModalCompra('Agregue al menos un producto a la orden de compra.')
      return
    }
    if (itemsCompra.some((i) => i.cantidad <= 0 || i.costoUnitario <= 0)) {
      setErrorModalCompra('Todas las cantidades y costos deben ser mayores a 0.')
      return
    }

    try {
      setGuardandoCompra(true)
      setErrorModalCompra('')
      const creada = await createCompra({
        numeroFactura: numeroFactura.trim(),
        proveedor: proveedorNombre.trim(),
        fecha: fechaCompra,
        items: itemsCompra.map((i) => ({
          productoId: i.productoId,
          cantidad: Math.floor(i.cantidad),
          costoUnitario: Number(i.costoUnitario)
        }))
      })

      setCompras((prev) => [creada, ...prev])
      setModalNueva(false)
      mostrar('exito', `Compra ${creada.numeroFactura} registrada y stock actualizado.`)
      cargarTodo({ buscar, desde, hasta })
    } catch (err) {
      if (err.response?.status === 400) {
        setErrorModalCompra(mensajeValidacion(err))
      } else if (err.response?.status !== 401) {
        setErrorModalCompra(mensajeApi(err, 'No fue posible registrar la compra.'))
      }
    } finally {
      setGuardandoCompra(false)
    }
  }

  async function guardarProveedor(e) {
    e.preventDefault()
    if (!provEmpresa.trim()) {
      setErrorModalProv('El nombre de la empresa es obligatorio.')
      return
    }

    try {
      setGuardandoProv(true)
      setErrorModalProv('')
      const nuevo = await createProveedor({
        ruc: provRuc.trim() || null,
        nombreEmpresa: provEmpresa.trim(),
        contactoNombre: provContacto.trim() || null,
        telefono: provTelefono.trim() || null
      })

      setProveedores((prev) =>
        [...prev, nuevo].sort((a, b) => a.nombreEmpresa.localeCompare(b.nombreEmpresa))
      )
      setProveedorNombre(nuevo.nombreEmpresa)
      setModalProv(false)
      setProvRuc('')
      setProvEmpresa('')
      setProvContacto('')
      setProvTelefono('')
      mostrar('exito', `Proveedor "${nuevo.nombreEmpresa}" registrado.`)
    } catch (err) {
      if (err.response?.status === 409) {
        setErrorModalProv('Ya existe un proveedor con ese RUC.')
      } else if (err.response?.status !== 401) {
        setErrorModalProv(mensajeApi(err, 'No fue posible registrar el proveedor.'))
      }
    } finally {
      setGuardandoProv(false)
    }
  }

  const productosFiltradosModal = useMemo(() => {
    const q = busquedaProd.trim().toLowerCase()
    if (!q) return productos.slice(0, 8)
    return productos
      .filter(
        (p) =>
          p.producto?.toLowerCase().includes(q) ||
          p.codigo?.toLowerCase().includes(q) ||
          p.marca?.toLowerCase().includes(q)
      )
      .slice(0, 10)
  }, [productos, busquedaProd])

  const totalInvertido = useMemo(
    () => compras.reduce((acc, c) => acc + Number(c.montoTotal || 0), 0),
    [compras]
  )

  return (
    <main className="contenedor">
      <div className="barra">
        <div>
          <h1 style={{ margin: 0 }}>Compras e Inventario</h1>
          <p className="subtitulo" style={{ margin: '4px 0 0' }}>
            Registro de facturas de proveedores y reposición automática de existencias.
          </p>
        </div>

        <div className="dash-accesos">
          <button
            type="button"
            className="btn-secundario"
            onClick={() => {
              setErrorModalProv('')
              setModalProv(true)
            }}
          >
            + Proveedor
          </button>
          <button type="button" className="btn btn-nuevo" onClick={abrirNuevaCompra}>
            + Registrar compra
          </button>
        </div>
      </div>

      <Mensaje tipo="error" texto={errorCarga} />

      <div className="resumen">
        <div className="resumen-item">
          <span>{compras.length}</span>
          <small>Compras registradas</small>
        </div>
        <div className="resumen-item">
          <span>C$ {totalInvertido.toFixed(2)}</span>
          <small>Inversión total en compras</small>
        </div>
        <div className="resumen-item">
          <span>{proveedores.length}</span>
          <small>Proveedores activos</small>
        </div>
      </div>

      <form className="barra" onSubmit={aplicarFiltros}>
        <input
          type="text"
          className="buscador"
          placeholder="Buscar por N.º factura o proveedor..."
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
        {(buscar || desde || hasta) && (
          <button type="button" className="btn-secundario" onClick={limpiarFiltros}>
            Limpiar
          </button>
        )}
      </form>

      {cargando ? (
        <p className="mensaje">Cargando compras...</p>
      ) : compras.length === 0 ? (
        <p>No hay compras registradas con los filtros actuales.</p>
      ) : (
        <table className="tabla-datos">
          <thead>
            <tr>
              <th>N.º Factura</th>
              <th>Fecha</th>
              <th>Proveedor</th>
              <th>Registrado por</th>
              <th className="num">Monto Total</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {compras.map((c) => (
              <tr key={c.id}>
                <td>
                  <strong>{c.numeroFactura}</strong>
                </td>
                <td>{formatearFechaCorta(c.fecha)}</td>
                <td>{c.proveedor}</td>
                <td>{c.usuario || '—'}</td>
                <td className="num">
                  <strong>C$ {Number(c.montoTotal).toFixed(2)}</strong>
                </td>
                <td className="celda-acciones">
                  <button
                    type="button"
                    className="btn-sec-sm"
                    onClick={() => verDetalle(c.id)}
                  >
                    Ver detalle
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {/* Modal: Detalle de Compra */}
      {(compraDetalle || cargandoDetalle) && (
        <Modal
          titulo={
            compraDetalle
              ? `Detalle de Compra · ${compraDetalle.numeroFactura}`
              : 'Cargando compra...'
          }
          onCerrar={() => {
            setCompraDetalle(null)
            setCargandoDetalle(false)
          }}
        >
          {cargandoDetalle || !compraDetalle ? (
            <p className="mensaje">Cargando productos de la factura...</p>
          ) : (
            <div>
              <div className="comprobante-datos" style={{ marginBottom: 12 }}>
                <div>
                  <small>Proveedor</small>
                  <strong>{compraDetalle.proveedor}</strong>
                </div>
                <div>
                  <small>Fecha factura</small>
                  <strong>{formatearFechaCorta(compraDetalle.fecha)}</strong>
                </div>
                <div>
                  <small>Registrado por</small>
                  <strong>{compraDetalle.usuario || '—'}</strong>
                </div>
                <div>
                  <small>Monto Total</small>
                  <strong>C$ {Number(compraDetalle.montoTotal).toFixed(2)}</strong>
                </div>
              </div>

              <table className="tabla-datos">
                <thead>
                  <tr>
                    <th>Código</th>
                    <th>Producto</th>
                    <th className="num">Cantidad</th>
                    <th className="num">Costo Unit.</th>
                    <th className="num">Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {(compraDetalle.detalles ?? []).map((d) => (
                    <tr key={d.id}>
                      <td>{d.codigo}</td>
                      <td>{d.producto}</td>
                      <td className="num">{d.cantidad}</td>
                      <td className="num">C$ {Number(d.costo).toFixed(2)}</td>
                      <td className="num">
                        <strong>C$ {Number(d.subtotal).toFixed(2)}</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Modal>
      )}

      {/* Modal: Registrar Compra */}
      {modalNueva && (
        <Modal
          titulo="Registrar entrada de mercancía (Compra)"
          onCerrar={() => !guardandoCompra && setModalNueva(false)}
          bloqueado={guardandoCompra}
          cerrarAlClicFondo={false}
        >
          <form onSubmit={guardarCompra} className="formulario">
            <Mensaje tipo="error" texto={errorModalCompra} />

            <div className="fila-doble">
              <div className="campo">
                <label>N.º Factura Proveedor *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej. FAC-00148"
                  value={numeroFactura}
                  onChange={(e) => setNumeroFactura(e.target.value)}
                />
              </div>

              <div className="campo">
                <label>Fecha *</label>
                <input
                  type="date"
                  required
                  value={fechaCompra}
                  onChange={(e) => setFechaCompra(e.target.value)}
                />
              </div>
            </div>

            <div className="campo">
              <label>Proveedor *</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="text"
                  list="lista-proveedores-datalist"
                  required
                  placeholder="Seleccione o escriba el nombre del proveedor..."
                  value={proveedorNombre}
                  onChange={(e) => setProveedorNombre(e.target.value)}
                  style={{ flex: 1 }}
                />
                <datalist id="lista-proveedores-datalist">
                  {proveedores.map((p) => (
                    <option key={p.id} value={p.nombreEmpresa} />
                  ))}
                </datalist>
                <button
                  type="button"
                  className="btn-secundario"
                  onClick={() => {
                    setErrorModalProv('')
                    setModalProv(true)
                  }}
                >
                  + Nuevo
                </button>
              </div>
            </div>

            <div className="campo">
              <label>Agregar productos al ingreso</label>
              <input
                type="text"
                placeholder="Buscar producto por código o nombre..."
                value={busquedaProd}
                onChange={(e) => setBusquedaProd(e.target.value)}
              />
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 6,
                  marginTop: 8
                }}
              >
                {productosFiltradosModal.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="btn-sec-sm"
                    onClick={() => agregarProductoACompra(p)}
                  >
                    + {p.producto} ({p.codigo})
                  </button>
                ))}
              </div>
            </div>

            {itemsCompra.length > 0 && (
              <div style={{ overflowX: 'auto', marginTop: 8 }}>
                <table className="tabla-datos">
                  <thead>
                    <tr>
                      <th>Producto</th>
                      <th className="num">Stock Act.</th>
                      <th className="num">Cantidad</th>
                      <th className="num">Costo Unit. (C$)</th>
                      <th className="num">Subtotal</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {itemsCompra.map((item) => (
                      <tr key={item.productoId}>
                        <td>
                          <strong>{item.producto}</strong>
                          <div style={{ fontSize: '0.78rem', color: 'var(--texto-suave)' }}>
                            {item.codigo}
                          </div>
                        </td>
                        <td className="num">{item.existenciaActual}</td>
                        <td className="num">
                          <input
                            type="number"
                            min="1"
                            step="1"
                            value={item.cantidad}
                            onChange={(e) =>
                              actualizarLineaCompra(item.productoId, 'cantidad', e.target.value)
                            }
                            style={{ width: 74, textAlign: 'right' }}
                          />
                        </td>
                        <td className="num">
                          <input
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={item.costoUnitario}
                            onChange={(e) =>
                              actualizarLineaCompra(
                                item.productoId,
                                'costoUnitario',
                                e.target.value
                              )
                            }
                            style={{ width: 92, textAlign: 'right' }}
                          />
                        </td>
                        <td className="num">
                          <strong>
                            C$ {(item.cantidad * item.costoUnitario).toFixed(2)}
                          </strong>
                        </td>
                        <td className="num">
                          <button
                            type="button"
                            className="btn-danger-sm"
                            onClick={() => quitarLineaCompra(item.productoId)}
                          >
                            ×
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginTop: 14,
                paddingTop: 10,
                borderTop: '1px solid var(--borde)'
              }}
            >
              <div>
                <small style={{ color: 'var(--texto-suave)' }}>Total de la compra</small>
                <div style={{ fontSize: '1.25rem', fontWeight: 800 }}>
                  C$ {totalNuevaCompra.toFixed(2)}
                </div>
              </div>

              <div className="acciones-form">
                <button
                  type="button"
                  className="btn-secundario"
                  disabled={guardandoCompra}
                  onClick={() => setModalNueva(false)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn" disabled={guardandoCompra}>
                  {guardandoCompra ? 'Guardando...' : 'Guardar ingreso'}
                </button>
              </div>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal: Nuevo Proveedor */}
      {modalProv && (
        <Modal
          titulo="Registrar nuevo proveedor"
          onCerrar={() => !guardandoProv && setModalProv(false)}
          bloqueado={guardandoProv}
          cerrarAlClicFondo={false}
        >
          <form onSubmit={guardarProveedor} className="formulario">
            <Mensaje tipo="error" texto={errorModalProv} />

            <div className="campo">
              <label>Nombre de la empresa *</label>
              <input
                type="text"
                required
                placeholder="Ej. Distribuidora El Occidente S.A."
                value={provEmpresa}
                onChange={(e) => setProvEmpresa(e.target.value)}
              />
            </div>

            <div className="fila-doble">
              <div className="campo">
                <label>RUC (opcional)</label>
                <input
                  type="text"
                  placeholder="Ej. J0310000000000"
                  value={provRuc}
                  onChange={(e) => setProvRuc(e.target.value)}
                />
              </div>

              <div className="campo">
                <label>Teléfono</label>
                <input
                  type="text"
                  placeholder="Ej. 8888-0000"
                  value={provTelefono}
                  onChange={(e) => setProvTelefono(e.target.value)}
                />
              </div>
            </div>

            <div className="campo">
              <label>Nombre de contacto</label>
              <input
                type="text"
                placeholder="Ej. Carlos Mendoza"
                value={provContacto}
                onChange={(e) => setProvContacto(e.target.value)}
              />
            </div>

            <div className="acciones-form">
              <button
                type="button"
                className="btn-secundario"
                disabled={guardandoProv}
                onClick={() => setModalProv(false)}
              >
                Cancelar
              </button>
              <button type="submit" className="btn" disabled={guardandoProv}>
                {guardandoProv ? 'Guardando...' : 'Guardar proveedor'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      <ToastContainer toasts={toasts} />
    </main>
  )
}

export default Compras
