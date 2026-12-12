function Mensaje({ tipo = 'error', texto }) {
  if (!texto) return null

  return (
    <p className={`alerta alerta-${tipo}`} role="alert">
      {texto}
    </p>
  )
}

export default Mensaje
