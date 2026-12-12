import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import Menu from './Menu'

function Layout() {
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
        <Outlet />
      </div>
    </div>
  )
}

export default Layout
