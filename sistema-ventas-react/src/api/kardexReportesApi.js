import api from './api'

export const getKardex = async (params = {}) =>
  (await api.get('/api/Kardex', { params })).data
export const registrarAjusteKardex = async (payload) =>
  (await api.post('/api/Kardex/ajuste', payload)).data
export const getRentabilidad = async (params = {}) =>
  (await api.get('/api/Reportes/rentabilidad', { params })).data

export const descargarReporteCsv = async (tipo = 'ventas', params = {}) => {
  const res = await api.get('/api/Reportes/exportar-csv', {
    params: { tipo, ...params },
    responseType: 'blob'
  })
  const url = window.URL.createObjectURL(new Blob([res.data], { type: 'text/csv;charset=utf-8;' }))
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', `reporte_${tipo}_${new Date().toISOString().slice(0, 10)}.csv`)
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(url)
}
