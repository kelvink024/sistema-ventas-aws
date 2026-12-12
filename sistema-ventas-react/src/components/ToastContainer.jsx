function ToastContainer({ toasts }) {
  if (toasts.length === 0) return null

  return (
    <div className="toast-contenedor" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast-${t.tipo}`} role="status">
          {t.texto}
        </div>
      ))}
    </div>
  )
}

export default ToastContainer
