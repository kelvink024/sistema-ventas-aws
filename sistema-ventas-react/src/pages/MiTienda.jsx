import { useEffect, useState } from 'react'
import {
  getMiTienda,
  resolverLogoUrl,
  updateMiTienda,
  uploadLogoTienda
} from '../api/tiendaApi'
import { mensajeApi } from '../api/errores'
import { useAuth } from '../auth/useAuth'
import { useToasts } from '../hooks/useToasts'
import Mensaje from '../components/Mensaje'
import ToastContainer from '../components/ToastContainer'

function MiTienda() {
  const { setTienda } = useAuth()
  const { toasts, mostrar } = useToasts()

  const [form, setForm] = useState({
    nombre: '',
    ruc: '',
    direccion: '',
    telefono: '',
    mensajePie: ''
  })
  const [logoUrl, setLogoUrl] = useState('')
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [subiendoLogo, setSubiendoLogo] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    async function cargar() {
      try {
        setCargando(true)
        const data = await getMiTienda()
        setForm({
          nombre: data.nombre || '',
          ruc: data.ruc || '',
          direccion: data.direccion || '',
          telefono: data.telefono || '',
          mensajePie: data.mensajePie || ''
        })
        setLogoUrl(data.logoUrl || '')
        setTienda(data)
        localStorage.setItem('tienda', JSON.stringify(data))
      } catch (err) {
        if (err.response?.status !== 401) {
          setError(mensajeApi(err, 'No fue posible cargar los datos de la tienda.'))
        }
      } finally {
        setCargando(false)
      }
    }
    cargar()
  }, [setTienda])

  function cambiar(e) {
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  async function guardarDatos(e) {
    e.preventDefault()
    if (!form.nombre.trim()) {
      setError('El nombre comercial de la tienda es obligatorio.')
      return
    }

    try {
      setGuardando(true)
      setError('')
      const actualizada = await updateMiTienda(form)
      setTienda(actualizada)
      localStorage.setItem('tienda', JSON.stringify(actualizada))
      mostrar('exito', 'Datos de la tienda actualizados. Se reflejarán en facturas y tickets.')
    } catch (err) {
      if (err.response?.status !== 401) {
        setError(mensajeApi(err, 'No fue posible guardar los datos de la tienda.'))
      }
    } finally {
      setGuardando(false)
    }
  }

  async function handleSeleccionLogo(e) {
    const archivo = e.target.files?.[0]
    if (!archivo) return

    try {
      setSubiendoLogo(true)
      setError('')
      const actualizada = await uploadLogoTienda(archivo)
      setLogoUrl(actualizada.logoUrl || '')
      setTienda(actualizada)
      localStorage.setItem('tienda', JSON.stringify(actualizada))
      mostrar('exito', 'Logo de la tienda actualizado correctamente.')
    } catch (err) {
      if (err.response?.status !== 401) {
        setError(mensajeApi(err, 'No fue posible subir el logo.'))
      }
    } finally {
      setSubiendoLogo(false)
      e.target.value = ''
    }
  }

  const logoSrc = resolverLogoUrl(logoUrl)

  return (
    <main className="contenedor">
      <h1>Configuración de Mi Tienda</h1>
      <p className="subtitulo">
        Personalice el nombre comercial, datos fiscales y logo que aparecerán en el menú y en la impresión de facturas y tickets de 80 mm.
      </p>

      <Mensaje tipo="error" texto={error} />

      {cargando ? (
        <p className="mensaje">Cargando configuración de tienda...</p>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
            gap: '20px',
            alignItems: 'start',
            marginTop: '14px'
          }}
        >
          {/* Tarjeta 1: Logo y vista previa del encabezado del recibo */}
          <section
            style={{
              background: 'var(--superficie)',
              border: '1px solid var(--borde)',
              borderRadius: '14px',
              padding: '20px'
            }}
          >
            <h2 style={{ marginTop: 0, fontSize: '1.1rem' }}>Logo y Vista Previa de Factura</h2>
            <p className="campo-ayuda" style={{ marginBottom: 14 }}>
              Formateado en PNG, JPG, WEBP o SVG (máx. 5 MB).
            </p>

            <div
              style={{
                border: '1px dashed var(--borde)',
                borderRadius: '12px',
                padding: '18px',
                textAlign: 'center',
                background: 'var(--fondo)',
                marginBottom: 14
              }}
            >
              {logoSrc ? (
                <img
                  src={logoSrc}
                  alt="Logo de la tienda"
                  style={{
                    maxHeight: 92,
                    maxWidth: '100%',
                    objectFit: 'contain',
                    marginBottom: 10
                  }}
                />
              ) : (
                <div
                  style={{
                    width: 64,
                    height: 64,
                    margin: '0 auto 10px',
                    borderRadius: 12,
                    background: 'var(--primario-suave)',
                    color: 'var(--primario)',
                    display: 'grid',
                    placeItems: 'center',
                    fontWeight: 800,
                    fontSize: '1.4rem'
                  }}
                >
                  {(form.nombre || 'T').charAt(0).toUpperCase()}
                </div>
              )}

              <div style={{ fontWeight: 800, fontSize: '1.05rem' }}>
                {form.nombre || 'Nombre de su Tienda'}
              </div>
              {form.ruc && (
                <div style={{ fontSize: '0.85rem', color: 'var(--texto-suave)' }}>
                  RUC: {form.ruc}
                </div>
              )}
              {form.direccion && (
                <div style={{ fontSize: '0.85rem', color: 'var(--texto-suave)' }}>
                  {form.direccion}
                </div>
              )}
              {form.telefono && (
                <div style={{ fontSize: '0.85rem', color: 'var(--texto-suave)' }}>
                  Tel: {form.telefono}
                </div>
              )}
              {form.mensajePie && (
                <div
                  style={{
                    marginTop: 10,
                    paddingTop: 8,
                    borderTop: '1px dashed var(--borde)',
                    fontSize: '0.82rem',
                    fontStyle: 'italic'
                  }}
                >
                  “{form.mensajePie}”
                </div>
              )}
            </div>

            <label className="btn" style={{ display: 'inline-block', cursor: 'pointer' }}>
              {subiendoLogo ? 'Subiendo logo...' : 'Seleccionar y subir logo'}
              <input
                type="file"
                accept=".png,.jpg,.jpeg,.webp,.svg,image/*"
                onChange={handleSeleccionLogo}
                disabled={subiendoLogo}
                style={{ display: 'none' }}
              />
            </label>
          </section>

          {/* Tarjeta 2: Datos comerciales */}
          <section
            style={{
              background: 'var(--superficie)',
              border: '1px solid var(--borde)',
              borderRadius: '14px',
              padding: '20px'
            }}
          >
            <h2 style={{ marginTop: 0, fontSize: '1.1rem' }}>Datos Comerciales y Fiscales</h2>

            <form onSubmit={guardarDatos} className="form-producto">
              <div className="campo">
                <label htmlFor="nombre">Nombre comercial de la tienda *</label>
                <input
                  id="nombre"
                  name="nombre"
                  value={form.nombre}
                  onChange={cambiar}
                  placeholder="Ej. Ferretería San José"
                  required
                />
              </div>

              <div className="campo">
                <label htmlFor="ruc">Número RUC / Identificación fiscal</label>
                <input
                  id="ruc"
                  name="ruc"
                  value={form.ruc}
                  onChange={cambiar}
                  placeholder="Ej. J0310000123456"
                />
              </div>

              <div className="campo">
                <label htmlFor="telefono">Teléfono / WhatsApp</label>
                <input
                  id="telefono"
                  name="telefono"
                  value={form.telefono}
                  onChange={cambiar}
                  placeholder="Ej. +505 8888-0000"
                />
              </div>

              <div className="campo">
                <label htmlFor="direccion">Dirección del local</label>
                <input
                  id="direccion"
                  name="direccion"
                  value={form.direccion}
                  onChange={cambiar}
                  placeholder="Ej. Del parque central 2 cuadras al norte, León"
                />
              </div>

              <div className="campo">
                <label htmlFor="mensajePie">Mensaje al pie de factura / ticket</label>
                <input
                  id="mensajePie"
                  name="mensajePie"
                  value={form.mensajePie}
                  onChange={cambiar}
                  placeholder="Ej. ¡Gracias por su compra! No se aceptan devoluciones después de 48h."
                />
              </div>

              <div className="acciones-form">
                <button type="submit" className="btn" disabled={guardando}>
                  {guardando ? 'Guardando...' : 'Guardar datos de tienda'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      <ToastContainer toasts={toasts} />
    </main>
  )
}

export default MiTienda
