import { RUTAS } from '../routes/rutas'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { createProducto } from '../api/productosApi'
import { mensajeValidacion } from '../api/errores'
import Mensaje from '../components/Mensaje'
import ProductoForm from '../components/ProductoForm'

function ProductoCrear() {
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  async function guardar(payload) {
    try {
      setGuardando(true)
      setError('')

      await createProducto(payload)
      navigate(RUTAS.PRODUCTOS, {
        state: { mensaje: 'Producto creado correctamente.' }
      })
    } catch (err) {
      const estado = err.response?.status

      if (estado === 400) {
        setError(mensajeValidacion(err))
      } else if (estado === 403) {
        setError('No tiene permiso para crear productos.')
      } else if (estado === 409) {
        setError('Ya existe un producto con ese código.')
      } else if (estado !== 401) {
        setError('No fue posible guardar el producto.')
      }
    } finally {
      setGuardando(false)
    }
  }

  return (
    <>
      <main className="contenedor contenedor-form">
        <h1>Nuevo producto</h1>
        <Mensaje tipo="error" texto={error} />
        <ProductoForm
          onSubmit={guardar}
          submitText="Guardar"
          guardando={guardando}
        />
      </main>
    </>
  )
}

export default ProductoCrear
