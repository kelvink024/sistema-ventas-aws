import { Navigate, Route, Routes } from 'react-router-dom'
import './App.css'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Productos from './pages/Productos'
import ProductoCrear from './pages/ProductoCrear'
import ProductoEditar from './pages/ProductoEditar'
import Usuarios from './pages/Usuarios'
import Perfil from './pages/Perfil'
import AcercaDe from './pages/AcercaDe'
import Administracion from './pages/Administracion'
import Ventas from './pages/Ventas'
import VentaNueva from './pages/VentaNueva'
import Compras from './pages/Compras'
import MiTienda from './pages/MiTienda'
import NegociosGlobal from './pages/NegociosGlobal'
import Caja from './pages/Caja'
import Clientes from './pages/Clientes'
import KardexReportes from './pages/KardexReportes'
import ProtectedRoute from './auth/ProtectedRoute'
import RoleRoute from './auth/RoleRoute'
import Layout from './components/Layout'
import { useAuth } from './auth/useAuth'
import { RUTAS } from './routes/rutas'

function InicioPorRol() {
  const { usuario, tienda } = useAuth()
  if (usuario?.role === 'cliente') {
    return <Navigate to={RUTAS.VENTAS} replace />
  }
  if (usuario?.role === 'superadmin' && !tienda) {
    return <Navigate to={RUTAS.NEGOCIOS} replace />
  }
  return <Navigate to={RUTAS.DASHBOARD} replace />
}

function SoloGestion({ children }) {
  const { usuario, tienda } = useAuth()
  if (usuario?.role === 'cliente') {
    return <Navigate to={RUTAS.VENTAS} replace />
  }
  if (usuario?.role === 'superadmin' && !tienda) {
    return <Navigate to={RUTAS.NEGOCIOS} replace />
  }
  return children
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<InicioPorRol />} />
      <Route path={RUTAS.LOGIN} element={<Login />} />
      <Route path="/login" element={<Navigate to={RUTAS.LOGIN} replace />} />

      <Route
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route
          path={RUTAS.NEGOCIOS}
          element={
            <RoleRoute rolesPermitidos={['superadmin']}>
              <NegociosGlobal />
            </RoleRoute>
          }
        />
        <Route
          path={RUTAS.CAJA}
          element={
            <SoloGestion>
              <Caja />
            </SoloGestion>
          }
        />
        <Route
          path={RUTAS.CLIENTES}
          element={
            <SoloGestion>
              <Clientes />
            </SoloGestion>
          }
        />
        <Route
          path={RUTAS.KARDEX_REPORTES}
          element={
            <SoloGestion>
              <RoleRoute rolesPermitidos={['superadmin', 'admin', 'gerente']}>
                <KardexReportes />
              </RoleRoute>
            </SoloGestion>
          }
        />
        <Route
          path={RUTAS.DASHBOARD}
          element={
            <SoloGestion>
              <Dashboard />
            </SoloGestion>
          }
        />
        <Route
          path={RUTAS.VENTAS}
          element={
            <SoloGestion>
              <Ventas />
            </SoloGestion>
          }
        />
        <Route
          path={RUTAS.VENTA_NUEVA}
          element={
            <SoloGestion>
              <VentaNueva />
            </SoloGestion>
          }
        />
        <Route
          path={RUTAS.COMPRAS}
          element={
            <SoloGestion>
              <RoleRoute rolesPermitidos={['superadmin', 'admin', 'gerente']}>
                <Compras />
              </RoleRoute>
            </SoloGestion>
          }
        />
        <Route
          path={RUTAS.PRODUCTOS}
          element={
            <SoloGestion>
              <Productos />
            </SoloGestion>
          }
        />
        <Route
          path={RUTAS.PRODUCTO_NUEVO}
          element={
            <SoloGestion>
              <RoleRoute rolesPermitidos={['superadmin', 'admin', 'gerente']}>
                <ProductoCrear />
              </RoleRoute>
            </SoloGestion>
          }
        />
        <Route
          path={RUTAS.PRODUCTO_EDITAR()}
          element={
            <SoloGestion>
              <RoleRoute rolesPermitidos={['superadmin', 'admin', 'gerente']}>
                <ProductoEditar />
              </RoleRoute>
            </SoloGestion>
          }
        />
        <Route
          path={RUTAS.USUARIOS}
          element={
            <RoleRoute rolesPermitidos={['superadmin', 'admin', 'gerente']}>
              <Usuarios />
            </RoleRoute>
          }
        />
        <Route
          path={RUTAS.MI_TIENDA}
          element={
            <SoloGestion>
              <RoleRoute rolesPermitidos={['superadmin', 'admin', 'gerente']}>
                <MiTienda />
              </RoleRoute>
            </SoloGestion>
          }
        />
        <Route path={RUTAS.PERFIL} element={<Perfil />} />
        <Route path={RUTAS.ACERCA_DE} element={<AcercaDe />} />
        <Route
          path={RUTAS.ADMINISTRACION}
          element={
            <RoleRoute rolesPermitidos={['superadmin', 'admin']}>
              <Administracion />
            </RoleRoute>
          }
        />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
