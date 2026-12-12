import { Navigate } from 'react-router-dom'
import { useAuth } from './useAuth'

function RoleRoute({ rolesPermitidos, children }) {
  const { usuario, autenticado, cargandoAuth } = useAuth()

  if (cargandoAuth) {
    return <p className="mensaje">Cargando...</p>
  }

  if (!autenticado) {
    return <Navigate to="/login" replace />
  }

  if (!rolesPermitidos.includes(usuario?.role)) {
    return (
      <div className="mensaje-error">
        <p>No tiene permiso para acceder a esta sección.</p>
      </div>
    )
  }

  return children
}

export default RoleRoute
