import api from './api'

export const getUsuarios = async () => {
  const response = await api.get('/api/Users')
  return response.data
}

export const getUsuarioById = async (id) => {
  const response = await api.get(`/api/Users/${id}`)
  return response.data
}

export const createUsuario = async (usuario) => {
  const response = await api.post('/api/Users', usuario)
  return response.data
}

export const updateUsuario = async (id, usuario) => {
  await api.put(`/api/Users/${id}`, usuario)
}

export const setEstadoUsuario = async (id, activo) => {
  await api.patch(`/api/Users/${id}/estado`, { activo })
}

export const resetPasswordUsuario = async (id, password) => {
  await api.put(`/api/Users/${id}/password`, { password })
}
