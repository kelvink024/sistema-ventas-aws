import { RUTAS } from '../routes/rutas'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  createTienda,
  getTodasLasTiendas,
  resolverLogoUrl,
  setEstadoTienda,
  updateTiendaPorId,
  uploadLogoTiendaPorId
} from '../api/tiendaApi'
import { mensajeApi } from '../api/errores'
import { useAuth } from '../auth/useAuth'
import { useToasts } from '../hooks/useToasts'
import Modal from '../components/Modal'
import ToastContainer from '../components/ToastContainer'

const FORM_INICIAL = {
  nombre: '',
  ruc: '',
  direccion: '',
  telefono: '',
  mensajePie: '¡Gracias por su preferencia!',
  crearAdmin: true,
  adminName: '',
  adminUsername: '',
  adminEmail: '',
  adminPassword: ''
}

function NegociosGlobal() {
  const { entrarATienda } = useAuth()
  const { toasts, mostrar } = useToasts()
  const navigate = useNavigate()

  const [tiendas, setTiendas] = useState([])
  const [cargando, setCargando] = useState(true)
  const [busqueda, setBusqueda] = useState('')
  const [filtroEstado, setFiltroEstado] = useState('')

  const [modalNueva, setModalNueva] = useState(false)
  const [tiendaEditando, setTiendaEditando] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const [subiendoLogo, setSubiendoLogo] = useState(false)
  const [errorModal, setErrorModal] = useState('')

  const [form, setForm] = useState(FORM_INICIAL)
  const [formEdit, setFormEdit] = useState({
    nombre: '',
    ruc: '',
    direccion: '',
    telefono: '',
    mensajePie: ''
  })

  async function cargar() {
    try {
      setCargando(true)
      setTiendas(await getTodasLasTiendas())
    } catch (err) {
      if (err.response?.status !== 401) {
        mostrar('error', mensajeApi(err, 'No fue posible cargar el listado de negocios.'))
      }
    } finally {
      setCargando(false)
    }
  }

  useEffect(() => {
    cargar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function handleIngresar(t) {
    await entrarATienda(t)
    navigate(RUTAS.DASHBOARD)
  }

  function abrirModalCrear() {
    setErrorModal('')
    setForm(FORM_INICIAL)
    setModalNueva(true)
  }

  function abrirModalEditar(t) {
    setErrorModal('')
    setTiendaEditando(t)
    setFormEdit({
      nombre: t.nombre || '',
      ruc: t.ruc || '',
      direccion: t.direccion || '',
      telefono: t.telefono || '',
      mensajePie: t.mensajePie || ''
    })
  }

  async function handleCrearNegocio(e) {
    e.preventDefault()
    if (!form.nombre.trim()) {
      setErrorModal('El nombre comercial del negocio es obligatorio.')
      return
    }

    if (form.crearAdmin) {
      if (!form.adminName.trim()) {
        setErrorModal('El nombre completo del administrador es obligatorio.')
        return
      }
      if (!form.adminUsername.trim() || !/^[a-zA-Z0-9._-]+$/.test(form.adminUsername.trim())) {
        setErrorModal('El usuario del administrador es obligatorio (solo letras, números, punto o guion bajo).')
        return
      }
      if (form.adminPassword.length < 6) {
        setErrorModal('La contraseña del administrador debe tener al menos 6 caracteres.')
        return
      }
    }

    try {
      setGuardando(true)
      setErrorModal('')
      const creada = await createTienda({
        ...form,
        adminEmail: form.adminEmail.trim() || null
      })
      setTiendas((prev) => [
        ...prev,
        {
          ...creada,
          activa: true,
          totalUsuarios: form.crearAdmin ? 1 : 0,
          totalProductos: 0,
          totalVentas: 0
        }
      ])
      setModalNueva(false)
      mostrar(
        'exito',
        form.crearAdmin
          ? `Negocio "${creada.nombre}" y administrador "@${form.adminUsername.trim().toLowerCase()}" creados.`
          : `Negocio "${creada.nombre}" creado en blanco.`
      )
    } catch (err) {
      if (err.response?.status !== 401) {
        setErrorModal(mensajeApi(err, 'No fue posible crear el negocio.'))
      }
    } finally {
      setGuardando(false)
    }
  }

  async function handleGuardarEdicion(e) {
    e.preventDefault()
    if (!formEdit.nombre.trim()) {
      setErrorModal('El nombre comercial es obligatorio.')
      return
    }

    try {
      setGuardando(true)
      setErrorModal('')
      const actualizada = await updateTiendaPorId(tiendaEditando.id, formEdit)
      setTiendas((prev) =>
        prev.map((t) => (t.id === actualizada.id ? actualizada : t))
      )
      setTiendaEditando(null)
      mostrar('exito', `Datos de "${actualizada.nombre}" actualizados.`)
    } catch (err) {
      if (err.response?.status !== 401) {
        setErrorModal(mensajeApi(err, 'No fue posible actualizar el negocio.'))
      }
    } finally {
      setGuardando(false)
    }
  }

  async function handleLogoEdicion(e) {
    const archivo = e.target.files?.[0]
    if (!archivo || !tiendaEditando) return

    try {
      setSubiendoLogo(true)
      setErrorModal('')
      const actualizada = await uploadLogoTiendaPorId(tiendaEditando.id, archivo)
      setTiendaEditando((prev) => ({ ...prev, logoUrl: actualizada.logoUrl }))
      setTiendas((prev) =>
        prev.map((t) => (t.id === tiendaEditando.id ? { ...t, logoUrl: actualizada.logoUrl } : t))
      )
      mostrar('exito', 'Logo del negocio actualizado.')
    } catch (err) {
      if (err.response?.status !== 401) {
        setErrorModal(mensajeApi(err, 'No fue posible subir el logo.'))
      }
    } finally {
      setSubiendoLogo(false)
      e.target.value = ''
    }
  }

  async function handleCambiarEstado(t) {
    const activar = !t.activa
    const confirmar = window.confirm(
      activar
        ? `¿Reactivar el negocio "${t.nombre}"? Sus usuarios podrán volver a iniciar sesión.`
        : `¿Suspender el negocio "${t.nombre}"? Sus usuarios no podrán iniciar sesión hasta reactivarlo.`
    )
    if (!confirmar) return

    try {
      await setEstadoTienda(t.id, activar)
      setTiendas((prev) =>
        prev.map((x) => (x.id === t.id ? { ...x, activa: activar } : x))
      )
      mostrar('exito', activar ? `Negocio "${t.nombre}" reactivado.` : `Negocio "${t.nombre}" suspendido.`)
    } catch (err) {
      if (err.response?.status !== 401) {
        mostrar('error', mensajeApi(err, 'No fue posible cambiar el estado del negocio.'))
      }
    }
  }

  const totalActivos = tiendas.filter((t) => t.activa).length
  const totalUsuariosGlobal = tiendas.reduce((s, t) => s + Number(t.totalUsuarios || 0), 0)
  const totalProductosGlobal = tiendas.reduce((s, t) => s + Number(t.totalProductos || 0), 0)
  const totalVentasGlobal = tiendas.reduce((s, t) => s + Number(t.totalVentas || 0), 0)

  const filtradas = tiendas.filter((t) => {
    const q = busqueda.toLowerCase()
    const coincideTexto =
      t.nombre?.toLowerCase().includes(q) ||
      t.ruc?.toLowerCase().includes(q) ||
      t.direccion?.toLowerCase().includes(q)
    const coincideEstado =
      filtroEstado === '' ||
      (filtroEstado === 'activas' && t.activa) ||
      (filtroEstado === 'suspendidas' && !t.activa)

    return coincideTexto && coincideEstado
  })

  return (
    <main className="contenedor">
      <h1>Panel Universal de Negocios</h1>
      <p className="subtitulo">
        Supervisión global de inquilinos SaaS: administre negocios, active o suspenda servicios y entre a operar cualquier panel.
      </p>

      {/* KPIs Globales */}
      <section className="resumen" style={{ marginBottom: 14 }}>
        <div className="resumen-item">
          <span>Negocios activos</span>
          <strong>
            {totalActivos} / {tiendas.length}
          </strong>
        </div>
        <div className="resumen-item">
          <span>Usuarios globales</span>
          <strong>{totalUsuariosGlobal}</strong>
        </div>
        <div className="resumen-item">
          <span>Productos en plataforma</span>
          <strong>{totalProductosGlobal}</strong>
        </div>
        <div className="resumen-item">
          <span>Facturación acumulada</span>
          <strong>C$ {totalVentasGlobal.toFixed(2)}</strong>
        </div>
      </section>

      <div className="barra">
        <button className="btn btn-nuevo" onClick={abrirModalCrear}>
          + Nuevo negocio
        </button>

        <button className="btn-secundario" onClick={() => navigate(RUTAS.USUARIOS)}>
          Gestionar usuarios
        </button>

        <select
          className="selector"
          value={filtroEstado}
          onChange={(e) => setFiltroEstado(e.target.value)}
        >
          <option value="">Todos los estados</option>
          <option value="activas">Solo activos</option>
          <option value="suspendidas">Solo suspendidos</option>
        </select>

        <input
          type="text"
          className="buscador"
          placeholder="Buscar por nombre, RUC o dirección..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
      </div>

      {cargando ? (
        <p className="mensaje">Cargando negocios...</p>
      ) : filtradas.length === 0 ? (
        <p>No se encontraron negocios con los filtros seleccionados.</p>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(265px, 1fr))',
            gap: '12px',
            marginTop: '10px'
          }}
        >
          {filtradas.map((t) => {
            const logoSrc = resolverLogoUrl(t.logoUrl)
            return (
              <article
                key={t.id}
                style={{
                  background: 'var(--superficie)',
                  border: `1px solid ${t.activa ? 'var(--borde)' : 'var(--peligro)'}`,
                  borderRadius: '10px',
                  padding: '13px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '10px',
                  boxShadow: 'var(--sombra)',
                  opacity: t.activa ? 1 : 0.88
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
                      {logoSrc ? (
                        <img
                          src={logoSrc}
                          alt={t.nombre}
                          style={{
                            width: 36,
                            height: 36,
                            borderRadius: 8,
                            objectFit: 'contain',
                            background: 'var(--fondo)',
                            padding: 3,
                            border: '1px solid var(--borde)',
                            flexShrink: 0
                          }}
                        />
                      ) : (
                        <div
                          style={{
                            width: 36,
                            height: 36,
                            borderRadius: 8,
                            background: 'var(--primario-claro)',
                            color: 'var(--primario)',
                            display: 'grid',
                            placeItems: 'center',
                            fontWeight: 800,
                            fontSize: '0.95rem',
                            flexShrink: 0
                          }}
                        >
                          {(t.nombre || 'N').charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div style={{ minWidth: 0 }}>
                        <span style={{ fontSize: '0.68rem', color: 'var(--texto-suave)', fontWeight: 700, display: 'block' }}>
                          NEGOCIO #{t.id}
                        </span>
                        <h3 style={{ margin: 0, fontSize: '0.95rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {t.nombre}
                        </h3>
                      </div>
                    </div>

                    <span
                      className={`badge ${t.activa ? 'badge-activo' : 'badge-inactivo'}`}
                      style={{ flexShrink: 0 }}
                    >
                      {t.activa ? 'Activa' : 'Suspendida'}
                    </span>
                  </div>

                  <div style={{ fontSize: '0.78rem', color: 'var(--texto-suave)', display: 'grid', gap: 2 }}>
                    <div><strong>RUC:</strong> {t.ruc || 'Sin registrar'}</div>
                    <div><strong>Dir:</strong> {t.direccion || 'Sin dirección'}</div>
                    <div><strong>Tel:</strong> {t.telefono || 'Sin teléfono'}</div>
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(3, 1fr)',
                      gap: 4,
                      marginTop: 8,
                      paddingTop: 8,
                      borderTop: '1px solid var(--borde)',
                      textAlign: 'center',
                      fontSize: '0.75rem'
                    }}
                  >
                    <div>
                      <div style={{ color: 'var(--texto-suave)' }}>Usuarios</div>
                      <strong>{t.totalUsuarios ?? 0}</strong>
                    </div>
                    <div>
                      <div style={{ color: 'var(--texto-suave)' }}>Productos</div>
                      <strong>{t.totalProductos ?? 0}</strong>
                    </div>
                    <div>
                      <div style={{ color: 'var(--texto-suave)' }}>Ventas</div>
                      <strong>C$ {Number(t.totalVentas ?? 0).toFixed(0)}</strong>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'grid', gap: 6 }}>
                  <button
                    type="button"
                    className="btn"
                    style={{ width: '100%', padding: '6px 10px', fontSize: '0.82rem' }}
                    onClick={() => handleIngresar(t)}
                  >
                    Entrar al panel →
                  </button>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                    <button
                      type="button"
                      className="btn-editar-sm"
                      style={{ width: '100%', padding: '5px 8px' }}
                      onClick={() => abrirModalEditar(t)}
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      className={t.activa ? 'btn-danger-sm' : 'btn-ok-sm'}
                      style={{ width: '100%', padding: '5px 8px' }}
                      onClick={() => handleCambiarEstado(t)}
                    >
                      {t.activa ? 'Suspender' : 'Reactivar'}
                    </button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {/* Modal Crear Negocio + Administrador opcional */}
      {modalNueva && (
        <Modal
          titulo="Nuevo negocio en blanco"
          onCerrar={() => !guardando && setModalNueva(false)}
          bloqueado={guardando}
        >
          <form className="form-producto" onSubmit={handleCrearNegocio}>
            {errorModal && <p className="alerta alerta-error">{errorModal}</p>}

            <div className="campo">
              <label htmlFor="nombre">Nombre comercial del negocio *</label>
              <input
                id="nombre"
                value={form.nombre}
                onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                placeholder="Ej. Ferretería El Norte"
                autoFocus
                required
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div className="campo">
                <label htmlFor="ruc">RUC (opcional)</label>
                <input
                  id="ruc"
                  value={form.ruc}
                  onChange={(e) => setForm({ ...form, ruc: e.target.value })}
                />
              </div>
              <div className="campo">
                <label htmlFor="telefono">Teléfono (opcional)</label>
                <input
                  id="telefono"
                  value={form.telefono}
                  onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                />
              </div>
            </div>

            <div className="campo">
              <label htmlFor="direccion">Dirección (opcional)</label>
              <input
                id="direccion"
                value={form.direccion}
                onChange={(e) => setForm({ ...form, direccion: e.target.value })}
              />
            </div>

            <div
              style={{
                padding: '10px 12px',
                borderRadius: 8,
                background: 'var(--superficie-alt)',
                border: '1px solid var(--borde)',
                marginTop: 4
              }}
            >
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, cursor: 'pointer', margin: 0 }}>
                <input
                  type="checkbox"
                  checked={form.crearAdmin}
                  onChange={(e) => setForm({ ...form, crearAdmin: e.target.checked })}
                />
                Crear cuenta de Administrador de Tienda ahora
              </label>

              {form.crearAdmin && (
                <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
                  <div className="campo">
                    <label htmlFor="adminName">Nombre completo del dueño / admin *</label>
                    <input
                      id="adminName"
                      value={form.adminName}
                      onChange={(e) => setForm({ ...form, adminName: e.target.value })}
                      placeholder="Ej. María López"
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <div className="campo">
                      <label htmlFor="adminUsername">Usuario (username) *</label>
                      <input
                        id="adminUsername"
                        value={form.adminUsername}
                        onChange={(e) => setForm({ ...form, adminUsername: e.target.value })}
                        placeholder="Ej. ferreteria_norte"
                      />
                    </div>
                    <div className="campo">
                      <label htmlFor="adminPassword">Contraseña inicial *</label>
                      <input
                        id="adminPassword"
                        type="password"
                        value={form.adminPassword}
                        onChange={(e) => setForm({ ...form, adminPassword: e.target.value })}
                        placeholder="Mínimo 6 caracteres"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="acciones-form">
              <button type="submit" className="btn" disabled={guardando}>
                {guardando ? 'Creando...' : 'Crear negocio'}
              </button>
              <button
                type="button"
                className="btn-secundario"
                onClick={() => setModalNueva(false)}
                disabled={guardando}
              >
                Cancelar
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal Edición Directa del Negocio y Logo */}
      {tiendaEditando && (
        <Modal
          titulo={`Editar negocio #${tiendaEditando.id}`}
          onCerrar={() => !guardando && !subiendoLogo && setTiendaEditando(null)}
          bloqueado={guardando || subiendoLogo}
        >
          <form className="form-producto" onSubmit={handleGuardarEdicion}>
            {errorModal && <p className="alerta alerta-error">{errorModal}</p>}

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: 10,
                borderRadius: 8,
                background: 'var(--superficie-alt)',
                border: '1px solid var(--borde)'
              }}
            >
              {tiendaEditando.logoUrl ? (
                <img
                  src={resolverLogoUrl(tiendaEditando.logoUrl)}
                  alt="Logo"
                  style={{ width: 46, height: 46, objectFit: 'contain', borderRadius: 6 }}
                />
              ) : (
                <div
                  style={{
                    width: 46,
                    height: 46,
                    borderRadius: 6,
                    background: 'var(--primario-claro)',
                    color: 'var(--primario)',
                    display: 'grid',
                    placeItems: 'center',
                    fontWeight: 800
                  }}
                >
                  {(formEdit.nombre || 'N').charAt(0).toUpperCase()}
                </div>
              )}
              <div>
                <label className="btn-secundario" style={{ cursor: 'pointer', padding: '5px 10px', fontSize: '0.8rem' }}>
                  {subiendoLogo ? 'Subiendo...' : 'Cambiar logo'}
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp,.svg,image/*"
                    onChange={handleLogoEdicion}
                    disabled={subiendoLogo}
                    style={{ display: 'none' }}
                  />
                </label>
              </div>
            </div>

            <div className="campo">
              <label htmlFor="editNombre">Nombre comercial *</label>
              <input
                id="editNombre"
                value={formEdit.nombre}
                onChange={(e) => setFormEdit({ ...formEdit, nombre: e.target.value })}
                required
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div className="campo">
                <label htmlFor="editRuc">RUC</label>
                <input
                  id="editRuc"
                  value={formEdit.ruc}
                  onChange={(e) => setFormEdit({ ...formEdit, ruc: e.target.value })}
                />
              </div>
              <div className="campo">
                <label htmlFor="editTel">Teléfono</label>
                <input
                  id="editTel"
                  value={formEdit.telefono}
                  onChange={(e) => setFormEdit({ ...formEdit, telefono: e.target.value })}
                />
              </div>
            </div>

            <div className="campo">
              <label htmlFor="editDir">Dirección</label>
              <input
                id="editDir"
                value={formEdit.direccion}
                onChange={(e) => setFormEdit({ ...formEdit, direccion: e.target.value })}
              />
            </div>

            <div className="campo">
              <label htmlFor="editPie">Mensaje al pie del ticket</label>
              <input
                id="editPie"
                value={formEdit.mensajePie}
                onChange={(e) => setFormEdit({ ...formEdit, mensajePie: e.target.value })}
              />
            </div>

            <div className="acciones-form">
              <button type="submit" className="btn" disabled={guardando}>
                {guardando ? 'Guardando...' : 'Guardar cambios'}
              </button>
              <button
                type="button"
                className="btn-secundario"
                onClick={() => setTiendaEditando(null)}
                disabled={guardando}
              >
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

export default NegociosGlobal
