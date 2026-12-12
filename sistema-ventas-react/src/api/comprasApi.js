import api from './api'

export const getProveedores = async () => {
  const response = await api.get('/api/Compras/proveedores')
  return response.data
}

export const createProveedor = async (payload) => {
  const response = await api.post('/api/Compras/proveedores', payload)
  return response.data
}

export const getCompras = async ({ desde = '', hasta = '', buscar = '' } = {}) => {
  const params = {}
  if (desde) params.desde = desde
  if (hasta) params.hasta = hasta
  if (buscar.trim()) params.buscar = buscar.trim()

  const response = await api.get('/api/Compras', { params })
  return response.data
}

export const getCompraById = async (id) => {
  const response = await api.get(`/api/Compras/${id}`)
  return response.data
}

export const createCompra = async (payload) => {
  const response = await api.post('/api/Compras', payload)
  return response.data
}
