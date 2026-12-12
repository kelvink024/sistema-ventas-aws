// Convierte la respuesta 400 (ProblemDetails) de la API en un texto legible
export function mensajeValidacion(err) {
  const errores = err.response?.data?.errors

  if (errores && typeof errores === 'object') {
    const detalles = Object.values(errores).flat().join(' ')
    if (detalles) return `Revise los datos enviados. ${detalles}`
  }

  return 'Revise los datos enviados.'
}

// Mensaje para errores de la API de usuarios: { mensaje } o ProblemDetails
export function mensajeApi(err, porDefecto) {
  const data = err.response?.data

  if (data?.mensaje) return data.mensaje

  if (data?.errors && typeof data.errors === 'object') {
    const detalles = Object.values(data.errors).flat().join(' ')
    if (detalles) return detalles
  }

  return porDefecto
}
