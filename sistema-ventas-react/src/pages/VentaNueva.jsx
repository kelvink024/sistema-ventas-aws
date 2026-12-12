import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { getProductos } from '../api/productosApi'
import { getClientes } from '../api/clientesApi'
import { createVenta } from '../api/ventasApi'
import { mensajeApi } from '../api/errores'
import { useAuth } from '../auth/useAuth'
import { useToasts } from '../hooks/useToasts'
import { RUTAS } from '../routes/rutas'
import ComprobanteVentaModal from '../components/ComprobanteVentaModal'
import Mensaje from '../components/Mensaje'
import ToastContainer from '../components/ToastContainer'

const METODOS_PAGO = [
  { value: 'Efectivo', label: 'Efectivo' },
  { value: 'Tarjeta', label: 'Tarjeta' },
  { value: 'Transferencia', label: 'Transferencia' },
  { value: 'Credito', label: 'Crédito (Cuenta por cobrar)' }
]

function calcularPrecioLinea(prod, cantidad) {
  const mayorista =
    Number(prod.cMayorista) > 0 &&
    Number(prod.pMayorista) > 0 &&
    cantidad >= Number(prod.cMayorista)
  const precio = mayorista ? Number(prod.pMayorista) : Number(prod.precio)
  return {
    mayorista,
    precio,
    importe: Math.round(precio * cantidad * 100) / 100
  }
}

function VentaNueva() {
  const { usuario } = useAuth()
  const { toasts, mostrar } = useToasts()
  const buscadorRef = useRef(null)

  const [productos, setProductos] = useState([])
  const [clientes, setClientes] = useState([])
  const [clientId, setClientId] = useState('')
  const [cargando, setCargando] = useState(true)
  const [errorCarga, setErrorCarga] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const [cantidadesCatalogo, setCantidadesCatalogo] = useState({})

  const [carrito, setCarrito] = useState([])
  const [entidadNombre, setEntidadNombre] = useState('')
  const [metodoPago, setMetodoPago] = useState('Efectivo')
  const [descuento, setDescuento] = useState('')
  const [registrando, setRegistrando] = useState(false)
  const [errorVenta, setErrorVenta] = useState('')
  const [comprobante, setComprobante] = useState(null)

  const puedeDescuento =
    usuario?.role === 'superadmin' || usuario?.role === 'admin' || usuario?.role === 'gerente'

  async function cargarInventario() {
    try {
      setCargando(true)
      setErrorCarga('')
      const [lista, listaClientes] = await Promise.all([
        getProductos(),
        getClientes().catch(() => [])
      ])
      setProductos(lista || [])
      setClientes(listaClientes || [])
    } catch (err) {
      if (err.response?.status !== 401) {
        setErrorCarga('No fue posible cargar el inventario disponible.')
      }
    } finally {
      setCargando(false)
    }
  }

  useEffect(() => {
    cargarInventario()
  }, [])

  useEffect(() => {
    const manejarAtajos = (e) => {
      if (e.key === 'F2') {
        e.preventDefault()
        buscadorRef.current?.focus()
      } else if (e.key === 'F8') {
        e.preventDefault()
        document.getElementById('btn-confirmar-venta')?.click()
      }
    }
    window.addEventListener('keydown', manejarAtajos)
    return () => window.removeEventListener('keydown', manejarAtajos)
  }, [])

  const productosDisponibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    return productos.filter((p) => {
      if (!q) return true
      return (
        p.producto?.toLowerCase().includes(q) ||
        p.codigo?.toLowerCase().includes(q) ||
        p.marca?.toLowerCase().includes(q)
      )
    })
  }, [productos, busqueda])

  function agregarCantidad(prod, cantidadSumar = 1) {
    setErrorVenta('')
    const cant = Math.max(1, Math.floor(Number(cantidadSumar) || 1))

    if (prod.existencia <= 0) {
      mostrar('error', `"${prod.producto}" no tiene existencia disponible.`)
      return
    }

    setCarrito((prev) => {
      const idx = prev.findIndex((item) => item.producto.id === prod.id)
      const yaEnCaja = idx === -1 ? 0 : Number(prev[idx].cantidad) || 0
      const disponibleRestante = prod.existencia - yaEnCaja

      if (disponibleRestante <= 0) {
        mostrar(
          'error',
          `Stock máximo alcanzado para "${prod.producto}" (${prod.existencia}).`
        )
        return prev
      }

      const aSumar = Math.min(cant, disponibleRestante)
      if (cant > disponibleRestante) {
        mostrar(
          'error',
          `Solo quedan ${disponibleRestante} und. disponibles de "${prod.producto}".`
        )
      }

      if (idx === -1) {
        return [...prev, { producto: prod, cantidad: aSumar }]
      }
      return prev.map((item, i) =>
        i === idx ? { ...item, cantidad: yaEnCaja + aSumar } : item
      )
    })

    setCantidadesCatalogo((prev) => ({ ...prev, [prod.id]: 1 }))
  }

  function alPresionarEnterBusqueda(e) {
    if (e.key !== 'Enter') return
    e.preventDefault()
    const q = busqueda.trim().toLowerCase()
    if (!q) return

    const exacto = productos.find((p) => p.codigo?.toLowerCase() === q)
    const elegido = exacto || (productosDisponibles.length === 1 ? productosDisponibles[0] : null)

    if (elegido) {
      agregarCantidad(elegido, 1)
      setBusqueda('')
    }
  }

  function escribirCantidadCarrito(productoId, valorTexto) {
    setErrorVenta('')
    if (valorTexto === '') {
      setCarrito((prev) =>
        prev.map((item) =>
          item.producto.id === productoId ? { ...item, cantidad: '' } : item
        )
      )
      return
    }

    const numero = Math.floor(Number(valorTexto))
    if (!Number.isFinite(numero) || numero < 0) return

    setCarrito((prev) =>
      prev.map((item) => {
        if (item.producto.id !== productoId) return item
        const tope = Math.min(numero, item.producto.existencia)
        if (numero > item.producto.existencia) {
          mostrar(
            'error',
            `Disponible de "${item.producto.producto}": ${item.producto.existencia}.`
          )
        }
        return { ...item, cantidad: tope }
      })
    )
  }

  function normalizarCantidadCarrito(productoId) {
    setCarrito((prev) =>
      prev.map((item) => {
        if (item.producto.id !== productoId) return item
        const valido = Math.max(1, Number(item.cantidad) || 1)
        return { ...item, cantidad: Math.min(valido, item.producto.existencia) }
      })
    )
  }

  function ajustarPasoCarrito(productoId, delta) {
    setErrorVenta('')
    setCarrito((prev) =>
      prev.map((item) => {
        if (item.producto.id !== productoId) return item
        const actual = Number(item.cantidad) || 1
        const siguiente = Math.min(
          item.producto.existencia,
          Math.max(1, actual + delta)
        )
        return { ...item, cantidad: siguiente }
      })
    )
  }

  function quitarLinea(productoId) {
    setErrorVenta('')
    setCarrito((prev) => prev.filter((item) => item.producto.id !== productoId))
  }

  const lineasCalculadas = useMemo(() => {
    return carrito.map((item) => {
      const cantEfectiva = Math.max(1, Number(item.cantidad) || 1)
      return {
        ...item,
        cantEfectiva,
        ...calcularPrecioLinea(item.producto, cantEfectiva)
      }
    })
  }, [carrito])

  const totalUnidades = useMemo(
    () => lineasCalculadas.reduce((acc, l) => acc + l.cantEfectiva, 0),
    [lineasCalculadas]
  )

  const subtotal = useMemo(() => {
    const suma = lineasCalculadas.reduce((acc, l) => acc + l.importe, 0)
    return Math.round(suma * 100) / 100
  }, [lineasCalculadas])

  const descuentoNum = puedeDescuento ? Math.max(0, Number(descuento) || 0) : 0
  const total = Math.max(0, Math.round((subtotal - descuentoNum) * 100) / 100)

  async function confirmarVenta(e) {
    e.preventDefault()
    setErrorVenta('')

    if (carrito.length === 0) {
      setErrorVenta('Agregue al menos un producto al carrito.')
      return
    }

    if (metodoPago === 'Credito' && !clientId) {
      setErrorVenta('Seleccione un cliente registrado para poder registrar la venta al crédito.')
      return
    }

    if (descuentoNum > subtotal) {
      setErrorVenta('El descuento no puede superar el subtotal.')
      return
    }

    const payload = {
      items: carrito.map((item) => ({
        productoId: item.producto.id,
        cantidad: Math.max(1, Number(item.cantidad) || 1)
      })),
      clientId: clientId ? Number(clientId) : null,
      metodoPago,
      descuento: puedeDescuento ? descuentoNum : 0,
      entidadNombre: entidadNombre.trim()
    }

    try {
      setRegistrando(true)
      const ventaCreada = await createVenta(payload)
      setComprobante(ventaCreada)
      setCarrito([])
      setEntidadNombre('')
      setClientId('')
      setDescuento('')
      setMetodoPago('Efectivo')
      cargarInventario()
      buscadorRef.current?.focus()
    } catch (err) {
      const estado = err.response?.status
      if (estado !== 401) {
        setErrorVenta(
          mensajeApi(err, 'No fue posible registrar la venta. Revise los datos.')
        )
      }
    } finally {
      setRegistrando(false)
    }
  }

  return (
    <main className="contenedor">
      <div className="barra">
        <div>
          <h1 style={{ margin: 0 }}>Nueva venta (POS)</h1>
          <p className="subtitulo" style={{ margin: '4px 0 0' }}>
            Escanee código + Enter, use [F2] para buscar y [F8] para confirmar el cobro.
          </p>
        </div>

        <Link to={RUTAS.VENTAS} className="btn-secundario">
          Ver historial de ventas
        </Link>
      </div>

      <Mensaje tipo="error" texto={errorCarga} />

      {cargando ? (
        <p className="mensaje">Cargando catálogo de productos...</p>
      ) : (
        <div className="pos-grid">
          <section className="pos-panel">
            <div className="pos-buscador-box">
              <h2 style={{ fontSize: '1.1rem', margin: 0 }}>Catálogo disponible</h2>
              <input
                ref={buscadorRef}
                type="text"
                autoFocus
                className="buscador pos-buscador-grande"
                placeholder="Escanear código de barras [Enter] o buscar [F2]..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                onKeyDown={alPresionarEnterBusqueda}
              />
            </div>

            {productosDisponibles.length === 0 ? (
              <p>No se encontraron productos.</p>
            ) : (
              <div className="pos-lista-productos">
                {productosDisponibles.map((p) => {
                  const enCarrito =
                    Number(carrito.find((c) => c.producto.id === p.id)?.cantidad) || 0
                  const disponible = Math.max(0, p.existencia - enCarrito)
                  const sinStock = disponible <= 0
                  const tieneMayorista =
                    Number(p.cMayorista) > 0 && Number(p.pMayorista) > 0
                  const cantElegida = cantidadesCatalogo[p.id] ?? 1
                  const bajoMinimo = Number(p.existencia) <= Number(p.stockMinimo ?? 5)

                  return (
                    <div
                      key={p.id}
                      className={`pos-producto-item${p.existencia <= 0 ? ' agotado' : ''}`}
                    >
                      <div className="pos-producto-info">
                        <strong>{p.producto}</strong>
                        <small>
                          Código: <b>{p.codigo}</b> · Stock:{' '}
                          <b style={{ color: bajoMinimo ? 'var(--peligro)' : 'inherit' }}>
                            {p.existencia}
                          </b>
                          {enCarrito > 0 ? ` · En caja: ${enCarrito}` : ''}
                        </small>
                        {tieneMayorista && (
                          <div className="pos-mayorista-fila">
                            <span className="pos-tag-mayorista">
                              Mayorista: C$ {Number(p.pMayorista).toFixed(2)} desde {p.cMayorista} und.
                            </span>
                            {disponible >= Number(p.cMayorista) && (
                              <button
                                type="button"
                                className="pos-btn-lote"
                                onClick={() => agregarCantidad(p, Number(p.cMayorista))}
                              >
                                +{p.cMayorista} und.
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="pos-producto-accion">
                        <span className="pos-precio">
                          C$ {Number(p.precio).toFixed(2)}
                        </span>

                        {!sinStock && (
                          <input
                            type="number"
                            min={1}
                            max={disponible}
                            value={cantElegida}
                            aria-label={`Cantidad de ${p.producto}`}
                            className="pos-cant-catalogo"
                            onChange={(e) =>
                              setCantidadesCatalogo((prev) => ({
                                ...prev,
                                [p.id]: e.target.value
                              }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault()
                                agregarCantidad(p, cantElegida)
                              }
                            }}
                          />
                        )}

                        <button
                          type="button"
                          className="btn-nuevo pos-btn-agregar"
                          disabled={sinStock}
                          onClick={() => agregarCantidad(p, cantElegida)}
                        >
                          {p.existencia <= 0
                            ? 'Agotado'
                            : sinStock
                              ? 'Máx.'
                              : '+ Agregar'}
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>

          <section className="pos-panel pos-caja">
            <div className="pos-detalle-cabecera">
              <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Detalle de venta</h2>
              {lineasCalculadas.length > 0 && (
                <span className="badge badge-activo">
                  {lineasCalculadas.length} prod. · {totalUnidades} und.
                </span>
              )}
            </div>

            {errorVenta && <div className="alerta alerta-error">{errorVenta}</div>}

            {lineasCalculadas.length === 0 ? (
              <p className="pos-vacio">
                Aún no hay productos en la venta. Escanee un código arriba o pulse «+ Agregar» en el catálogo.
              </p>
            ) : (
              <div className="pos-tabla-wrap">
                <table className="tabla-datos pos-tabla-detalle">
                  <thead>
                    <tr>
                      <th>Producto</th>
                      <th style={{ textAlign: 'center' }}>Cantidad</th>
                      <th className="num">P. Unit</th>
                      <th className="num">Importe</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {lineasCalculadas.map((l) => (
                      <tr key={l.producto.id}>
                        <td>
                          <strong>{l.producto.producto}</strong>
                          <div style={{ fontSize: '0.78rem', color: 'var(--texto-suave)' }}>
                            {l.producto.codigo}
                            {l.mayorista && (
                              <span className="badge badge-activo" style={{ marginLeft: 8 }}>
                                Mayorista
                              </span>
                            )}
                          </div>
                        </td>
                        <td>
                          <div className="pos-stepper">
                            <button
                              type="button"
                              className="pos-step-btn"
                              onClick={() => ajustarPasoCarrito(l.producto.id, -1)}
                              disabled={l.cantEfectiva <= 1}
                              aria-label="Disminuir cantidad"
                            >
                              −
                            </button>
                            <input
                              type="number"
                              min={1}
                              max={l.producto.existencia}
                              value={l.cantidad}
                              onChange={(e) =>
                                escribirCantidadCarrito(l.producto.id, e.target.value)
                              }
                              onBlur={() => normalizarCantidadCarrito(l.producto.id)}
                              className="pos-input-cant"
                            />
                            <button
                              type="button"
                              className="pos-step-btn"
                              onClick={() => ajustarPasoCarrito(l.producto.id, 1)}
                              disabled={l.cantEfectiva >= l.producto.existencia}
                              aria-label="Aumentar cantidad"
                            >
                              +
                            </button>
                          </div>
                        </td>
                        <td className="num">C$ {l.precio.toFixed(2)}</td>
                        <td className="num">
                          <strong>C$ {l.importe.toFixed(2)}</strong>
                        </td>
                        <td className="num">
                          <button
                            type="button"
                            className="btn-danger-sm"
                            onClick={() => quitarLinea(l.producto.id)}
                            title="Quitar producto"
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

            <form onSubmit={confirmarVenta} className="pos-form-cobro">
              <div className="campo">
                <label htmlFor="clienteRegistrado">Cliente registrado (opcional / requerido en Crédito)</label>
                <select
                  id="clienteRegistrado"
                  value={clientId}
                  disabled={registrando}
                  onChange={(e) => {
                    const idSel = e.target.value
                    setClientId(idSel)
                    const cli = clientes.find((c) => String(c.id) === idSel)
                    if (cli) setEntidadNombre(cli.nombre)
                  }}
                >
                  <option value="">— Público general / Nombre libre —</option>
                  {clientes
                    .filter((c) => c.activo !== false)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre}
                        {Number(c.saldoPendiente) > 0
                          ? ` (Saldo: C$ ${Number(c.saldoPendiente).toFixed(2)})`
                          : ''}
                      </option>
                    ))}
                </select>
              </div>

              <div className="fila-dos">
                <div className="campo">
                  <label htmlFor="comprador">Nombre en recibo</label>
                  <input
                    id="comprador"
                    type="text"
                    placeholder="PUBLICO GENERAL"
                    value={entidadNombre}
                    onChange={(e) => setEntidadNombre(e.target.value)}
                    disabled={registrando}
                  />
                </div>

                <div className="campo">
                  <label htmlFor="metodoPago">Método de pago</label>
                  <select
                    id="metodoPago"
                    value={metodoPago}
                    onChange={(e) => setMetodoPago(e.target.value)}
                    disabled={registrando}
                  >
                    {METODOS_PAGO.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {puedeDescuento && (
                <div className="campo">
                  <label htmlFor="descuento">Descuento (C$)</label>
                  <input
                    id="descuento"
                    type="number"
                    min="0"
                    step="0.01"
                    max={subtotal}
                    placeholder="0.00"
                    value={descuento}
                    onChange={(e) => setDescuento(e.target.value)}
                    disabled={registrando}
                  />
                </div>
              )}

              <div className="pos-resumen-cobro">
                <div>
                  <span>Subtotal:</span>
                  <strong>C$ {subtotal.toFixed(2)}</strong>
                </div>
                {puedeDescuento && (
                  <div>
                    <span>Descuento:</span>
                    <strong>-C$ {descuentoNum.toFixed(2)}</strong>
                  </div>
                )}
                <div className="pos-total">
                  <span>Total a cobrar:</span>
                  <strong>C$ {total.toFixed(2)}</strong>
                </div>
              </div>

              <div className="acciones-form">
                <button
                  id="btn-confirmar-venta"
                  type="submit"
                  className="btn btn-nuevo pos-btn-cobrar"
                  style={{ flex: 1 }}
                  disabled={registrando || carrito.length === 0}
                >
                  {registrando ? 'Registrando venta...' : 'Confirmar y cobrar [F8]'}
                </button>
                {carrito.length > 0 && (
                  <button
                    type="button"
                    className="btn-secundario"
                    disabled={registrando}
                    onClick={() => {
                      setCarrito([])
                      setDescuento('')
                      setErrorVenta('')
                    }}
                  >
                    Vaciar
                  </button>
                )}
              </div>
            </form>
          </section>
        </div>
      )}

      <ComprobanteVentaModal
        venta={comprobante}
        cargando={false}
        recienCreada={true}
        onCerrar={() => setComprobante(null)}
      />

      <ToastContainer toasts={toasts} />
    </main>
  )
}

export default VentaNueva
