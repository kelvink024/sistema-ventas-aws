import api from './api'

export const getVentas = async ({ desde = '', hasta = '', buscar = '' } = {}) => {
  const params = {}
  if (desde) params.desde = desde
  if (hasta) {
    const fin = new Date(`${hasta}T00:00:00`)
    fin.setDate(fin.getDate() + 1)
    params.hasta = fin.toISOString().slice(0, 10)
  }
  if (buscar.trim()) params.buscar = buscar.trim()

  const response = await api.get('/api/Ventas', { params })
  return response.data
}

export const getVentaById = async (id) => {
  const response = await api.get(`/api/Ventas/${id}`)
  return response.data
}

export const createVenta = async (payload) => {
  const response = await api.post('/api/Ventas', payload)
  return response.data
}

export const anularVenta = async (id) => {
  const response = await api.post(`/api/Ventas/${id}/anular`)
  return response.data
}
