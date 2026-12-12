export function evaluarVencimiento(expira) {
  if (!expira) return null

  const textoFecha = String(expira).slice(0, 10)
  const partes = textoFecha.split('-').map(Number)
  if (partes.length !== 3 || partes.some(Number.isNaN)) return null

  const [anio, mes, dia] = partes
  const fechaExpira = new Date(anio, mes - 1, dia)
  const hoy = new Date()
  hoy.setHours(0, 0, 0, 0)

  const diasRestantes = Math.round(
    (fechaExpira.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24)
  )

  if (diasRestantes < 0) {
    return {
      estado: 'vencido',
      dias: diasRestantes,
      fechaTexto: textoFecha,
      etiqueta: `Vencido (${textoFecha})`
    }
  }

  if (diasRestantes <= 30) {
    return {
      estado: 'proximo',
      dias: diasRestantes,
      fechaTexto: textoFecha,
      etiqueta:
        diasRestantes === 0
          ? 'Vence hoy'
          : `Vence en ${diasRestantes} d. (${textoFecha})`
    }
  }

  return {
    estado: 'vigente',
    dias: diasRestantes,
    fechaTexto: textoFecha,
    etiqueta: textoFecha
  }
}
