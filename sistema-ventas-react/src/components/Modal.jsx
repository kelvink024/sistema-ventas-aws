import { useEffect } from 'react'

function Modal({
  titulo,
  onCerrar,
  bloqueado = false,
  cerrarAlClicFondo = true,
  children
}) {
  useEffect(() => {
    function alPulsar(e) {
      if (e.key === 'Escape' && !bloqueado) onCerrar()
    }

    document.addEventListener('keydown', alPulsar)
    const previo = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.removeEventListener('keydown', alPulsar)
      document.body.style.overflow = previo
    }
  }, [onCerrar, bloqueado])

  function clicEnFondo(e) {
    if (cerrarAlClicFondo && e.target === e.currentTarget && !bloqueado) {
      onCerrar()
    }
  }

  return (
    <div className="modal-fondo" onMouseDown={clicEnFondo}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-titulo"
      >
        <div className="modal-cabecera">
          <h2 id="modal-titulo">{titulo}</h2>
          <button
            type="button"
            className="modal-cerrar"
            onClick={onCerrar}
            disabled={bloqueado}
            aria-label="Cerrar"
          >
            ×
          </button>
        </div>
        <div className="modal-cuerpo">{children}</div>
      </div>
    </div>
  )
}

export default Modal
