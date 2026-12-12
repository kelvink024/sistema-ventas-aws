import api from './api'

export const getCajaActual = async () => (await api.get('/api/Caja/actual')).data
export const getHistorialCaja = async () => (await api.get('/api/Caja/historial')).data
export const abrirCaja = async (montoInicial) => (await api.post('/api/Caja/abrir', { montoInicial })).data
export const registrarMovimientoCaja = async (payload) => (await api.post('/api/Caja/movimiento', payload)).data
export const cerrarCaja = async (payload) => (await api.post('/api/Caja/cerrar', payload)).data
