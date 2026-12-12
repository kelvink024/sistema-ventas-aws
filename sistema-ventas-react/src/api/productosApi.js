import api from './api'

export const getProductos = async () => {
  const response = await api.get('/api/Articles')
  return response.data
}

export const getProductoById = async (id) => {
  const response = await api.get(`/api/Articles/${id}`)
  return response.data
}

export const createProducto = async (producto) => {
  const response = await api.post('/api/Articles', producto)
  return response.data
}

export const updateProducto = async (id, producto) => {
  await api.put(`/api/Articles/${id}`, producto)
}

export const deleteProducto = async (id) => {
  await api.delete(`/api/Articles/${id}`)
}
