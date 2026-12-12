import { RUTAS } from '../routes/rutas'
import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  headers: {
    'Content-Type': 'application/json'
  }
})

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }

    const tiendaActivaId = localStorage.getItem('tiendaActivaId')
    if (tiendaActivaId) {
      config.headers['X-Tienda-Id'] = tiendaActivaId
    }

    return config
  },
  (error) => Promise.reject(error)
)

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token')
      localStorage.removeItem('usuario')
      localStorage.removeItem('tienda')
      localStorage.removeItem('tiendaActivaId')
      if (window.location.pathname !== RUTAS.LOGIN) {
        window.location.href = RUTAS.LOGIN
      }
    }
    return Promise.reject(error)
  }
)

export default api
