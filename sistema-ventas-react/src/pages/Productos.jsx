import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  createProducto,
  deleteProducto,
  getProductoById,
  getProductos,
  updateProducto
} from '../api/productosApi'
import { getRubros } from '../api/catalogosApi'
import { mensajeValidacion } from '../api/errores'
import { useAuth } from '../auth/useAuth'
import { useToasts } from '../hooks/useToasts'
import { evaluarVencimiento } from '../utils/vencimiento'
import Mensaje from '../components/Mensaje'
import Modal from '../components/Modal'
import ProductoForm from '../components/ProductoForm'
import ProductoTabla from '../components/ProductoTabla'
import Resumen from '../components/Resumen'
import ToastContainer from '../components/ToastContainer'

function Productos() {
  const { usuario } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const { toasts, mostrar } = useToasts()

  const [productos, setProductos] = useState([])
  const [rubros, setRubros] = useState([])
  const [cargando, setCargando] = useState(true)
  const [errorCarga, setErrorCarga] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const [rubroSeleccionado, setRubroSeleccionado] = useState('')
  const [filtroEstado, setFiltroEstado] = useState('')
  const [modal, setModal] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const [errorModal, setErrorModal] = useState('')

  const puedeCrear = usuario?.role === 'admin' || usuario?.role === 'gerente'
  const puedeEditar = usuario?.role === 'admin' || usuario?.role === 'gerente'
  const puedeEliminar = usuario?.role === 'admin'

  async function cargar() {
    try {
      setCargando(true)
      setErrorCarga('')
      setProductos(await getProductos())
    } catch (err) {
      const estado = err.response?.status

      if (estado === 403) {
        setErrorCarga('No tiene permiso para ver los productos.')
      } else if (estado !== 401) {
        setErrorCarga('No fue posible cargar los productos.')
      }
      console.error(err)
    } finally {
      setCargando(false)
    }
  }

  async function cargarRubros() {
    try {
      setRubros(await getRubros())
    } catch (err) {
      console.error(err)
    }
  }

  useEffect(() => {
    cargar()
    cargarRubros()
  }, [])

  useEffect(() => {
    if (location.state?.mensaje) {
      mostrar('exito', location.state.mensaje)
      navigate(location.pathname, { replace: true, state: null })
    }
  }, [location, navigate, mostrar])

  function abrirModal(modo, producto = null) {
    setErrorModal('')
    setModal({ modo, producto })
  }

  function cerrarModal() {
    if (guardando) return
    setModal(null)
    setErrorModal('')
  }

  async function guardar(payload) {
    try {
      setGuardando(true)
      setErrorModal('')

      if (modal.modo === 'crear') {
        const creado = await createProducto(payload)
        setProductos((prev) => [...prev, creado])
        mostrar('exito', 'Producto creado correctamente.')
      } else {
        const id = modal.producto.id
        await updateProducto(id, payload)

        let actualizado
        try {
          actualizado = await getProductoById(id)
        } catch {
          actualizado = { ...modal.producto, ...payload }
        }

        setProductos((prev) => prev.map((p) => (p.id === id ? actualizado : p)))
        mostrar('exito', 'Producto actualizado correctamente.')
      }

      setModal(null)
      cargarRubros()
    } catch (err) {
      const estado = err.response?.status

      if (estado === 400) {
        setErrorModal(mensajeValidacion(err))
      } else if (estado === 403) {
        setErrorModal('No tiene permiso para esta operación.')
      } else if (estado === 404) {
        setModal(null)
        mostrar('error', 'El producto ya no existe.')
        cargar()
      } else if (estado === 409) {
        setErrorModal('Ya existe un producto con ese código.')
      } else if (estado !== 401) {
        setErrorModal('No fue posible guardar el producto.')
      }
    } finally {
      setGuardando(false)
    }
  }

  async function eliminar(producto) {
    const confirmar = window.confirm(
      `¿Desea eliminar "${producto.producto}" (código ${producto.codigo})?`
    )
    if (!confirmar) return

    try {
      await deleteProducto(producto.id)
      setProductos((prev) => prev.filter((p) => p.id !== producto.id))
      mostrar('exito', 'Producto eliminado correctamente.')
    } catch (err) {
      const estado = err.response?.status

      if (estado === 403) {
        mostrar('error', 'No tiene permiso para eliminar.')
      } else if (estado === 404) {
        setProductos((prev) => prev.filter((p) => p.id !== producto.id))
        mostrar('error', 'El producto ya no existe.')
      } else if (estado === 409) {
        mostrar(
          'error',
          'El producto no puede eliminarse porque tiene registros relacionados.'
        )
      } else if (estado !== 401) {
        mostrar('error', 'No fue posible eliminar el producto.')
      }
    }
  }

  const productosFiltrados = productos.filter((p) => {
    const texto = busqueda.toLowerCase()

    const coincideTexto =
      p.producto?.toLowerCase().includes(texto) ||
      p.codigo?.toLowerCase().includes(texto) ||
      p.marca?.toLowerCase().includes(texto)

    const coincideRubro =
      rubroSeleccionado === '' || p.rubro === rubroSeleccionado

    let coincideEstado = true
    if (filtroEstado === 'vencimiento') {
      const v = evaluarVencimiento(p.expira)
      coincideEstado = v?.estado === 'vencido' || v?.estado === 'proximo'
    } else if (filtroEstado === 'agotados') {
      coincideEstado = Number(p.existencia) <= 0
    } else if (filtroEstado === 'mayorista') {
      coincideEstado = Number(p.cMayorista) > 0 && Number(p.pMayorista) > 0
    }

    return coincideTexto && coincideRubro && coincideEstado
  })

  return (
    <main className="contenedor">
      <h1>Productos</h1>

      <Mensaje tipo="error" texto={errorCarga} />

      {cargando ? (
        <p className="mensaje">Cargando productos...</p>
      ) : (
        <>
          <Resumen productos={productos} />

          <div className="barra">
            <h2>Productos registrados</h2>

            {puedeCrear && (
              <button className="btn btn-nuevo" onClick={() => abrirModal('crear')}>
                Nuevo producto
              </button>
            )}

            <select
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value)}
              className="selector"
              aria-label="Filtrar por estado"
            >
              <option value="">Todos los estados</option>
              <option value="vencimiento">Por vencer / Vencidos</option>
              <option value="agotados">Agotados</option>
              <option value="mayorista">Con precio mayorista</option>
            </select>

            <select
              value={rubroSeleccionado}
              onChange={(e) => setRubroSeleccionado(e.target.value)}
              className="selector"
            >
              <option value="">Todos los rubros</option>
              {rubros.map((rubro) => (
                <option key={rubro.id} value={rubro.id}>
                  {rubro.nombre}
                </option>
              ))}
            </select>

            <input
              type="text"
              placeholder="Buscar por nombre, código o marca..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="buscador"
            />
          </div>

          {errorCarga && productos.length === 0 && (
            <button className="btn" onClick={cargar}>
              Reintentar
            </button>
          )}

          {!errorCarga && productos.length === 0 && (
            <p>No hay productos registrados.</p>
          )}

          {productos.length > 0 && productosFiltrados.length === 0 && (
            <p>No se encontraron productos.</p>
          )}

          {productosFiltrados.length > 0 && (
            <ProductoTabla
              productos={productosFiltrados}
              puedeEditar={puedeEditar}
              puedeEliminar={puedeEliminar}
              onEditar={(p) => abrirModal('editar', p)}
              onEliminar={eliminar}
            />
          )}
        </>
      )}

      {modal && (
        <Modal
          titulo={modal.modo === 'crear' ? 'Nuevo producto' : 'Editar producto'}
          onCerrar={cerrarModal}
          bloqueado={guardando}
          cerrarAlClicFondo={false}
        >
          <ProductoForm
            key={modal.producto?.id ?? 'nuevo'}
            initialData={modal.producto}
            onSubmit={guardar}
            onCancelar={cerrarModal}
            submitText={modal.modo === 'crear' ? 'Guardar' : 'Actualizar'}
            guardando={guardando}
            error={errorModal}
          />
        </Modal>
      )}

      <ToastContainer toasts={toasts} />
    </main>
  )
}

export default Productos
