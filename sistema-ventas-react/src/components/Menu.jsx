import { useState } from 'react'
import { RUTAS } from '../routes/rutas'
import ModalAcercaDe from './ModalAcercaDe'
import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { resolverLogoUrl } from '../api/tiendaApi'
import { useTema } from '../hooks/useTema'

const MARCA = 'ASP-Commerce Hub'

const ETIQUETA_ROL = {
  superadmin: 'Admin Universal',
  admin: 'Admin de Tienda',
  gerente: 'Gerente',
  cliente: 'Cajero'
}

function Icono({ children }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

const iconos = {
  negocios: (
    <Icono>
      <path d="M3 21h18" />
      <path d="M5 21V7l8-4v18" />
      <path d="M19 21V11l-6-4" />
    </Icono>
  ),
  dashboard: (
    <Icono>
      <rect x="3" y="3" width="7" height="9" rx="1" />
      <rect x="14" y="3" width="7" height="5" rx="1" />
      <rect x="14" y="12" width="7" height="9" rx="1" />
      <rect x="3" y="16" width="7" height="5" rx="1" />
    </Icono>
  ),
  nuevaVenta: (
    <Icono>
      <circle cx="9" cy="20" r="1.5" />
      <circle cx="18" cy="20" r="1.5" />
      <path d="M2.5 3.5h2.5l2.2 11h11.3l2-7.5H6" />
    </Icono>
  ),
  ventas: (
    <Icono>
      <path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3z" />
      <line x1="9" y1="8" x2="15" y2="8" />
      <line x1="9" y1="12" x2="15" y2="12" />
    </Icono>
  ),
  compras: (
    <Icono>
      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
      <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
      <line x1="12" y1="22.08" x2="12" y2="12" />
    </Icono>
  ),
  productos: (
    <Icono>
      <path d="M20 7l-8-4-8 4v10l8 4 8-4V7z" />
      <path d="M12 12l8-5M12 12v9M12 12L4 7" />
    </Icono>
  ),
  usuarios: (
    <Icono>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 19.5c0-3.3 2.9-5.5 6.5-5.5s6.5 2.2 6.5 5.5" />
      <circle cx="17.5" cy="9" r="2.5" />
      <path d="M17.5 14c2.4 0 4.5 1.5 4.5 4" />
    </Icono>
  ),
  tienda: (
    <Icono>
      <path d="M3 9l1-5h16l1 5" />
      <path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" />
      <path d="M5 12v8h14v-8" />
    </Icono>
  ),
  perfil: (
    <Icono>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20c0-3.8 3.4-6.5 7.5-6.5s7.5 2.7 7.5 6.5" />
    </Icono>
  ),
  salir: (
    <Icono>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </Icono>
  ),
  volver: (
    <Icono>
      <line x1="19" y1="12" x2="5" y2="12" />
      <polyline points="12 19 5 12 12 5" />
    </Icono>
  ),
  sol: (
    <Icono>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </Icono>
  ),
  luna: (
    <Icono>
      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
    </Icono>
  ),
  acercaDe: (
    <Icono>
      <circle cx="12" cy="12" r="9" />
      <line x1="12" y1="16" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12.01" y2="8" />
    </Icono>
  ),
  chevron: (
    <Icono>
      <polyline points="15 18 9 12 15 6" />
    </Icono>
  )
}

function enlacesPorRol(rol, tieneTiendaActiva) {
  if (rol === 'superadmin') {
    if (!tieneTiendaActiva) {
      return [
        { to: RUTAS.NEGOCIOS, texto: 'Negocios', icono: iconos.negocios },
        { to: RUTAS.USUARIOS, texto: 'Usuarios', icono: iconos.usuarios },
        { to: RUTAS.PERFIL, texto: 'Perfil', icono: iconos.perfil }
      ]
    }
    return [
      { to: RUTAS.DASHBOARD, texto: 'Dashboard', icono: iconos.dashboard },
      { to: RUTAS.VENTA_NUEVA, texto: 'Nueva venta', icono: iconos.nuevaVenta },
      { to: RUTAS.VENTAS, texto: 'Ventas', icono: iconos.ventas },
      { to: RUTAS.COMPRAS, texto: 'Compras', icono: iconos.compras },
      { to: RUTAS.PRODUCTOS, texto: 'Productos', icono: iconos.productos },
      { to: RUTAS.USUARIOS, texto: 'Usuarios', icono: iconos.usuarios },
      { to: RUTAS.MI_TIENDA, texto: 'Mi Tienda', icono: iconos.tienda }
    ]
  }

  if (rol === 'cliente') {
    return [
      { to: RUTAS.VENTA_NUEVA, texto: 'Nueva venta', icono: iconos.nuevaVenta },
      { to: RUTAS.VENTAS, texto: 'Mis ventas', icono: iconos.ventas }
    ]
  }

  return [
    { to: RUTAS.DASHBOARD, texto: 'Dashboard', icono: iconos.dashboard },
    { to: RUTAS.VENTA_NUEVA, texto: 'Nueva venta', icono: iconos.nuevaVenta },
    { to: RUTAS.VENTAS, texto: 'Ventas', icono: iconos.ventas },
    { to: RUTAS.COMPRAS, texto: 'Compras', icono: iconos.compras },
    { to: RUTAS.PRODUCTOS, texto: 'Productos', icono: iconos.productos },
    { to: RUTAS.USUARIOS, texto: 'Usuarios', icono: iconos.usuarios },
    { to: RUTAS.MI_TIENDA, texto: 'Mi Tienda', icono: iconos.tienda },
    { to: RUTAS.PERFIL, texto: 'Perfil', icono: iconos.perfil }
  ]
}

function Menu({ colapsado = false, onToggle }) {
  const { usuario, tienda, salirDeTienda, logout } = useAuth()
  const { esOscuro, alternarTema } = useTema()
  const [mostrarAcercaDe, setMostrarAcercaDe] = useState(false)
  const navigate = useNavigate()

  function cerrarSesion() {
    logout()
    navigate(RUTAS.LOGIN)
  }

  function volverAPanelGlobal() {
    salirDeTienda()
    navigate(RUTAS.NEGOCIOS)
  }

  const esSuperAdmin = usuario?.role === 'superadmin'
  const enlaces = enlacesPorRol(usuario?.role, Boolean(tienda)).filter((item) => !(usuario?.esDemo && item.to === RUTAS.USUARIOS))
  const inicial = (usuario?.name?.[0] ?? '?').toUpperCase()
  const marcaActual = tienda?.nombre || MARCA

  return (
    <>
    <aside className="sidebar" aria-label="Menú principal">
      <div className="sidebar-cabecera">
        <span className="sidebar-marca" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {tienda?.logoUrl && (
            <img
              src={resolverLogoUrl(tienda.logoUrl)}
              alt=""
              style={{ width: 24, height: 24, borderRadius: 6, objectFit: 'cover', flexShrink: 0 }}
            />
          )}
          <span>{marcaActual}</span>
        </span>
        {onToggle && (
          <button
            type="button"
            className="sidebar-toggle"
            onClick={onToggle}
            aria-label={colapsado ? 'Expandir menú' : 'Colapsar menú'}
            title={colapsado ? 'Expandir menú' : 'Colapsar menú'}
          >
            {iconos.chevron}
          </button>
        )}
      </div>

      <nav className="sidebar-nav">
        {esSuperAdmin && tienda && (
          <button
            type="button"
            onClick={volverAPanelGlobal}
            className="sidebar-tema"
            style={{ marginBottom: 6 }}
            title="Volver al Panel Global"
          >
            {iconos.volver}
            <span className="etiqueta">Panel Global</span>
          </button>
        )}

        {enlaces.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === RUTAS.VENTAS}
            className={({ isActive }) => (isActive ? 'activo' : undefined)}
            title={item.texto}
          >
            {item.icono}
            <span className="etiqueta">{item.texto}</span>
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-pie">
        <div className="sidebar-usuario">
          <div className="sidebar-avatar" aria-hidden="true">
            {inicial}
          </div>
          <div className="usuario-datos">
            <div className="usuario-nombre">{usuario?.name}</div>
            <small>{ETIQUETA_ROL[usuario?.role] ?? usuario?.role}</small>
          </div>
        </div>

        <button
          type="button"
          className="sidebar-tema"
          onClick={() => setMostrarAcercaDe(true)}
          title="Acerca de"
        >
          {iconos.acercaDe}
          <span className="etiqueta">Acerca de</span>
        </button>

        <button
          type="button"
          className="sidebar-tema"
          onClick={alternarTema}
          title={esOscuro ? 'Tema claro' : 'Tema oscuro'}
        >
          {esOscuro ? iconos.sol : iconos.luna}
          <span className="etiqueta">{esOscuro ? 'Tema claro' : 'Tema oscuro'}</span>
        </button>

        <button
          type="button"
          className="sidebar-salir"
          onClick={cerrarSesion}
          title="Cerrar sesión"
        >
          {iconos.salir}
          <span className="etiqueta">Cerrar sesión</span>
        </button>
      </div>
    </aside>
    <ModalAcercaDe abierto={mostrarAcercaDe} onCerrar={() => setMostrarAcercaDe(false)} />
    </>
  )
}

export default Menu
