import { RUTAS } from '../routes/rutas'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { getProductoById, updateProducto } from '../api/productosApi'
import { mensajeValidacion } from '../api/errores'
import Mensaje from '../components/Mensaje'
import ProductoForm from '../components/ProductoForm'

function ProductoEditar() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [producto, setProducto] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    async function cargar() {
      try {
        setProducto(await getProductoById(id))
      } catch (err) {
        const estado = err.response?.status

        if (estado === 404) {
          setError('Producto no encontrado.')
        } else if (estado !== 401) {
          setError('No fue posible cargar el producto.')
        }
      } finally {
        setCargando(false)
      }
    }

    cargar()
  }, [id])

  async function guardar(payload) {
    try {
      setGuardando(true)
      setError('')

      await updateProducto(id, payload)
      navigate(RUTAS.PRODUCTOS, {
        state: { mensaje: 'Producto actualizado correctamente.' }
      })
    } catch (err) {
      const estado = err.response?.status

      if (estado === 400) {
        setError(mensajeValidacion(err))
      } else if (estado === 403) {
        setError('No tiene permiso para editar productos.')
      } else if (estado === 404) {
        setError('El producto ya no existe.')
      } else if (estado === 409) {
        setError('Ya existe otro producto con ese código.')
      } else if (estado !== 401) {
        setError('No fue posible actualizar el producto.')
      }
    } finally {
      setGuardando(false)
    }
  }

  return (
    <>
      <main className="contenedor contenedor-form">
        <h1>Editar producto</h1>
        <Mensaje tipo="error" texto={error} />

        {cargando && <p className="mensaje">Cargando producto...</p>}

        {!cargando && !producto && (
          <Link className="btn-secundario" to="/productos">
            Volver al listado
          </Link>
        )}

        {producto && (
          <ProductoForm
            initialData={producto}
            onSubmit={guardar}
            submitText="Actualizar"
            guardando={guardando}
          />
        )}
      </main>
    </>
  )
}

export default ProductoEditar
