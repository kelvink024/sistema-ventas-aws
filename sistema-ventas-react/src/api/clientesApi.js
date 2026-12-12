import api from './api'

export const getClientes = async (buscar = '') =>
  (await api.get('/api/Clientes', { params: buscar ? { buscar } : {} })).data
export const createCliente = async (payload) => (await api.post('/api/Clientes', payload)).data
export const updateCliente = async (id, payload) => (await api.put(`/api/Clientes/${id}`, payload)).data
export const getAbonosCliente = async (id) => (await api.get(`/api/Clientes/${id}/abonos`)).data
export const registrarAbonoCliente = async (id, payload) =>
  (await api.post(`/api/Clientes/${id}/abonos`, payload)).data
