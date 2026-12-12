import api from './api'

export const getRubros = async () => {
  const response = await api.get('/api/Catalogos/rubros')
  return response.data
}

export const getMarcas = async () => {
  const response = await api.get('/api/Catalogos/marcas')
  return response.data
}

export const getUnidades = async () => {
  const response = await api.get('/api/Catalogos/unidades')
  return response.data
}
