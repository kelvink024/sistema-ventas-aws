import { createContext, useCallback, useEffect, useState } from 'react'
import api from '../api/api'
import { getMiTienda } from '../api/tiendaApi'

export const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null)
  const [token, setToken] = useState(null)
  const [tienda, setTienda] = useState(null)
  const [cargandoAuth, setCargandoAuth] = useState(true)

  const refrescarTienda = useCallback(async () => {
    try {
      const usuarioActual = JSON.parse(localStorage.getItem('usuario') || 'null')
      const tiendaActivaId = localStorage.getItem('tiendaActivaId')

      // Si es superadmin y no ha entrado a un negocio específico, no pertenece a ninguno
      if ((usuarioActual?.role === 'superadmin' || usuarioActual?.esDemo) && !tiendaActivaId) {
        setTienda(null)
        localStorage.removeItem('tienda')
        return null
      }

      const data = await getMiTienda()
      setTienda(data)
      if (data) {
        localStorage.setItem('tienda', JSON.stringify(data))
      } else {
        localStorage.removeItem('tienda')
      }
      return data
    } catch {
      return null
    }
  }, [])

  useEffect(() => {
    const tokenGuardado = localStorage.getItem('token')
    const usuarioGuardado = localStorage.getItem('usuario')
    const tiendaGuardada = localStorage.getItem('tienda')

    if (tokenGuardado && usuarioGuardado) {
      try {
        const uParsed = JSON.parse(usuarioGuardado)
        setUsuario(uParsed)
        setToken(tokenGuardado)
        if (tiendaGuardada && ((!uParsed.esDemo && uParsed.role !== 'superadmin') || localStorage.getItem('tiendaActivaId'))) {
          setTienda(JSON.parse(tiendaGuardada))
        }
      } catch {
        localStorage.removeItem('token')
        localStorage.removeItem('usuario')
        localStorage.removeItem('tienda')
        localStorage.removeItem('tiendaActivaId')
      }
    }

    setCargandoAuth(false)
  }, [])

  useEffect(() => {
    if (token) {
      refrescarTienda()
    }
  }, [token, refrescarTienda])

  async function login(username, password) {
    const respuesta = await api.post('/api/Auth/login', { username, password })
    const datos = respuesta.data

    localStorage.removeItem('tiendaActivaId')
    localStorage.removeItem('tienda')

    const usuarioSesion = {
      name: datos.name,
      username: datos.username,
      email: datos.email,
      role: datos.role,
      tiendaId: datos.tiendaId,
      expiresAt: datos.expiresAt,
      esDemo: Boolean(datos.esDemo)
    }

    setToken(datos.token)
    setUsuario(usuarioSesion)
    setTienda(null)
    localStorage.setItem('token', datos.token)
    localStorage.setItem('usuario', JSON.stringify(usuarioSesion))

    if (datos.role !== 'superadmin' && !datos.esDemo) {
      await refrescarTienda()
    }

    return usuarioSesion
  }

  async function entrarATienda(tiendaSeleccionada) {
    localStorage.setItem('tiendaActivaId', String(tiendaSeleccionada.id))
    setTienda(tiendaSeleccionada)
    localStorage.setItem('tienda', JSON.stringify(tiendaSeleccionada))
    await refrescarTienda()
  }

  function salirDeTienda() {
    localStorage.removeItem('tiendaActivaId')
    localStorage.removeItem('tienda')
    setTienda(null)
  }

  function logout() {
    setToken(null)
    setUsuario(null)
    setTienda(null)
    localStorage.removeItem('token')
    localStorage.removeItem('usuario')
    localStorage.removeItem('tienda')
    localStorage.removeItem('tiendaActivaId')
  }

  const autenticado = Boolean(token)

  return (
    <AuthContext.Provider
      value={{
        usuario,
        token,
        tienda,
        setTienda,
        refrescarTienda,
        entrarATienda,
        salirDeTienda,
        autenticado,
        cargandoAuth,
        login,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
