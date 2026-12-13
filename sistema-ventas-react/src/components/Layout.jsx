import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import Menu from './Menu'
import { useAuth } from '../auth/useAuth'

function Layout() {
  const { usuario } = useAuth()
  const [colapsado, setColapsado] = useState(
    () => localStorage.getItem('menuColapsado') === 'true'
  )

  function alternar() {
    const nuevo = !colapsado
    setColapsado(nuevo)
    localStorage.setItem('menuColapsado', String(nuevo))
  }

  return (
    <div className={`app-layout${colapsado ? ' colapsado' : ''}`}>
      <Menu colapsado={colapsado} onToggle={alternar} />
      <div className="app-contenido">
        {usuario?.esDemo && (
          <div
            style={{
              background: 'rgba(245, 158, 11, 0.15)',
              borderBottom: '1px solid rgba(245, 158, 11, 0.4)',
              color: '#fbbf24',
              padding: '8px 16px',
              fontSize: '0.86rem',
              textAlign: 'center',
              fontWeight: 600
            }}
          >
            Modo Demostración (1 hora) · Puedes probar todas las funciones de Gerente; las acciones son simuladas y no modifican la base de datos.
          </div>
        )}
        <Outlet />
      </div>
    </div>
  )
}

export default Layout
