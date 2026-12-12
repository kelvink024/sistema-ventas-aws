import api from './api'

export function resolverLogoUrl(logoUrl) {
  if (!logoUrl) return ''
  if (/^https?:\/\//i.test(logoUrl) || logoUrl.startsWith('data:')) return logoUrl
  const base = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
  return `${base}${logoUrl.startsWith('/') ? '' : '/'}${logoUrl}`
}

export const getMiTienda = async () => {
  const response = await api.get('/api/Tienda/mi-tienda')
  return response.data
}

export const updateMiTienda = async (payload) => {
  const response = await api.put('/api/Tienda/mi-tienda', payload)
  return response.data
}

export const uploadLogoTienda = async (archivo) => {
  const formData = new FormData()
  formData.append('archivo', archivo)
  const response = await api.post('/api/Tienda/mi-tienda/logo', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  })
  return response.data
}

export const getTodasLasTiendas = async () => {
  const response = await api.get('/api/Tienda/todas')
  return response.data
}

export const createTienda = async (payload) => {
  const response = await api.post('/api/Tienda', payload)
  return response.data
}

export const updateTiendaPorId = async (id, payload) => {
  const response = await api.put(`/api/Tienda/${id}`, payload)
  return response.data
}

export const setEstadoTienda = async (id, activa) => {
  const response = await api.patch(`/api/Tienda/${id}/estado`, { activa })
  return response.data
}

export const uploadLogoTiendaPorId = async (id, archivo) => {
  const formData = new FormData()
  formData.append('archivo', archivo)
  const response = await api.post('/api/Tienda/mi-tienda/logo', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
      'X-Tienda-Id': String(id)
    }
  })
  return response.data
}
