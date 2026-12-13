import { useEffect, useState } from 'react'
import {
  createUsuario,
  getUsuarioById,
  getUsuarios,
  resetPasswordUsuario,
  setEstadoUsuario,
  updateUsuario
} from '../api/usuariosApi'
import { getTodasLasTiendas } from '../api/tiendaApi'
import { mensajeApi } from '../api/errores'
import { useAuth } from '../auth/useAuth'
import { useToasts } from '../hooks/useToasts'
import Modal from '../components/Modal'
import ToastContainer from '../components/ToastContainer'
import UsuarioForm from '../components/UsuarioForm'

const ROLES = [
  { valor: 'superadmin', etiqueta: 'Admin Universal' },
  { valor: 'admin', etiqueta: 'Admin de Tienda' },
  { valor: 'gerente', etiqueta: 'Gerente de Tienda' },
  { valor: 'cliente', etiqueta: 'Cajero / Vendedor' }
]

const etiquetaRol = (valor) =>
  ROLES.find((r) => r.valor === valor)?.etiqueta ?? valor

function formatearFecha(valor) {
  if (!valor) return '-'
  const fecha = new Date(valor)
  return Number.isNaN(fecha.getTime()) ? '-' : fecha.toLocaleDateString('es-NI')
}

function Usuarios() {
  const { usuario } = useAuth()
  const { toasts, mostrar } = useToasts()

  const [usuarios, setUsuarios] = useState([])
  const [tiendas, setTiendas] = useState([])
  const [cargando, setCargando] = useState(true)
  const [errorCarga, setErrorCarga] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const [rolFiltro, setRolFiltro] = useState('')
  const [modal, setModal] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const [errorModal, setErrorModal] = useState('')

  const esSuperAdmin = usuario?.role === 'superadmin'
  const esAdminTienda = usuario?.role === 'admin'

  const rolesDisponibles = esSuperAdmin
    ? ROLES
    : esAdminTienda
      ? ROLES.filter((r) => r.valor === 'gerente' || r.valor === 'cliente')
      : ROLES.filter((r) => r.valor === 'cliente')

  const esPropio = (u) =>
    u.username?.toLowerCase() === usuario?.username?.toLowerCase()

  async function cargar() {
    try {
      setCargando(true)
      setErrorCarga('')
      const listaUsuarios = await getUsuarios()
      setUsuarios(listaUsuarios)

      if (esSuperAdmin) {
        const listaTiendas = await getTodasLasTiendas()
        setTiendas(listaTiendas)
      }
    } catch (err) {
      const estado = err.response?.status
      if (estado === 403) {
        setErrorCarga('No tiene permiso para ver los usuarios.')
      } else if (estado !== 401) {
        setErrorCarga('No fue posible cargar los usuarios.')
      }
    } finally {
      setCargando(false)
    }
  }

  useEffect(() => {
    cargar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function abrirModal(modo, u = null) {
    setErrorModal('')
    setModal({ modo, usuario: u })
  }

  function cerrarModal() {
    if (guardando) return
    setModal(null)
    setErrorModal('')
  }

  async function guardar(datos) {
    try {
      setGuardando(true)
      setErrorModal('')

      if (modal.modo === 'crear') {
        const creado = await createUsuario(datos)
        setUsuarios((prev) => [...prev, creado])
        if (esSuperAdmin) {
          setTiendas(await getTodasLasTiendas())
        }
        mostrar(
          'exito',
          creado.role === 'admin' && !datos.tiendaId
            ? `Admin "${creado.username}" y tienda "${creado.tiendaNombre}" creados en limpio.`
            : `Usuario "${creado.username}" creado correctamente.`
        )
      } else if (modal.modo === 'editar') {
        await updateUsuario(modal.usuario.id, datos)
        const actualizado = await getUsuarioById(modal.usuario.id)
        setUsuarios((prev) =>
          prev.map((u) => (u.id === actualizado.id ? actualizado : u))
        )
        mostrar('exito', 'Usuario actualizado correctamente.')
      } else {
        await resetPasswordUsuario(modal.usuario.id, datos.password)
        mostrar('exito', 'Contraseña restablecida correctamente.')
      }

      setModal(null)
    } catch (err) {
      if (err.response?.status !== 401) {
        setErrorModal(mensajeApi(err, 'No fue posible guardar los cambios.'))
      }
    } finally {
      setGuardando(false)
    }
  }

  async function cambiarEstado(u) {
    const activar = !u.isActive
    const confirmar = window.confirm(
      activar
        ? `¿Activar a ${u.name} (${u.username})?`
        : `¿Desactivar a ${u.name} (${u.username})? Ya no podrá iniciar sesión.`
    )
    if (!confirmar) return

    try {
      await setEstadoUsuario(u.id, activar)
      setUsuarios((prev) =>
        prev.map((x) =>
          x.id === u.id
            ? { ...x, isActive: activar, status: activar ? 'Activo' : 'Inactivo' }
            : x
        )
      )
      mostrar('exito', activar ? 'Usuario activado.' : 'Usuario desactivado.')
    } catch (err) {
      if (err.response?.status !== 401) {
        mostrar('error', mensajeApi(err, 'No fue posible cambiar el estado.'))
      }
    }
  }

  const filtrados = usuarios.filter((u) => {
    const texto = busqueda.toLowerCase()
    const coincideTexto =
      u.name?.toLowerCase().includes(texto) ||
      u.username?.toLowerCase().includes(texto) ||
      u.tiendaNombre?.toLowerCase().includes(texto)
    const coincideRol = rolFiltro === '' || u.role === rolFiltro

    return coincideTexto && coincideRol
  })

  const titulos = {
    crear: 'Nuevo usuario',
    editar: 'Editar usuario',
    password: 'Restablecer contraseña'
  }

  return (
    <main className="contenedor">
      <h1>{esSuperAdmin ? 'Control Universal · Usuarios y Tiendas' : 'Equipo de Tienda'}</h1>
      <p className="subtitulo">
        {esSuperAdmin
          ? 'Cree administradores de tienda con entorno limpio o gestione cualquier usuario de las 4 jerarquías en todas las tiendas.'
          : 'Administre los gerentes y cajeros asignados exclusivamente a su tienda.'}
      </p>

      <div className="barra">
        <button className="btn btn-nuevo" onClick={() => abrirModal('crear')}>
          Nuevo usuario
        </button>

        {(esSuperAdmin || esAdminTienda) && (
          <select
            className="selector"
            value={rolFiltro}
            onChange={(e) => setRolFiltro(e.target.value)}
          >
            <option value="">Todos los roles</option>
            {rolesDisponibles.map((r) => (
              <option key={r.valor} value={r.valor}>
                {r.etiqueta}
              </option>
            ))}
          </select>
        )}

        <input
          type="text"
          className="buscador"
          placeholder="Buscar por nombre, username o tienda..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
      </div>

      {cargando && <p className="mensaje">Cargando usuarios...</p>}

      {!cargando && errorCarga && (
        <div className="mensaje-error">
          <p>{errorCarga}</p>
          <button onClick={cargar}>Reintentar</button>
        </div>
      )}

      {!cargando && filtrados.length > 0 && (
        <table className="tabla-datos">
          <thead>
            <tr>
              <th>Nombre</th>
              <th>Username</th>
              <th>Tienda</th>
              <th>Rol</th>
              <th>Estado</th>
              <th>Creado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {filtrados.map((u) => (
              <tr key={u.id}>
                <td>
                  {u.name}
                  {esPropio(u) && <span className="etiqueta-yo"> (usted)</span>}
                </td>
                <td>
                  <strong>{u.username}</strong>
                </td>
                <td>{u.tiendaNombre || `Tienda #${u.tiendaId}`}</td>
                <td>
                  <span className={`badge badge-rol-${u.role}`}>
                    {etiquetaRol(u.role)}
                  </span>
                  {u.esDemo && (
                    <span
                      className="badge"
                      style={{ marginLeft: 6, background: 'rgba(245, 158, 11, 0.18)', color: '#f59e0b' }}
                    >
                      Demo 1h
                    </span>
                  )}
                </td>
                <td>
                  <span
                    className={`badge ${u.isActive ? 'badge-activo' : 'badge-inactivo'}`}
                  >
                    {u.isActive ? 'Activo' : 'Inactivo'}
                  </span>
                </td>
                <td>{formatearFecha(u.createdAt)}</td>
                <td className="celda-acciones">
                  <button
                    className="btn-editar-sm"
                    onClick={() => abrirModal('editar', u)}
                  >
                    Editar
                  </button>
                  <button
                    className="btn-sec-sm"
                    onClick={() => abrirModal('password', u)}
                  >
                    Contraseña
                  </button>
                  <button
                    className={u.isActive ? 'btn-danger-sm' : 'btn-ok-sm'}
                    onClick={() => cambiarEstado(u)}
                    disabled={esPropio(u) && u.isActive}
                  >
                    {u.isActive ? 'Desactivar' : 'Activar'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {modal && (
        <Modal
          titulo={titulos[modal.modo]}
          onCerrar={cerrarModal}
          bloqueado={guardando}
        >
          <UsuarioForm
            key={`${modal.modo}-${modal.usuario?.id ?? 'nuevo'}`}
            modo={modal.modo}
            initialData={modal.usuario}
            rolesDisponibles={rolesDisponibles}
            tiendasDisponibles={tiendas}
            esSuperAdmin={esSuperAdmin}
            rolBloqueado={
              (!esSuperAdmin && !esAdminTienda) ||
              (modal.modo === 'editar' && esPropio(modal.usuario))
            }
            onSubmit={guardar}
            onCancelar={cerrarModal}
            guardando={guardando}
            error={errorModal}
          />
        </Modal>
      )}

      <ToastContainer toasts={toasts} />
    </main>
  )
}

export default Usuarios
