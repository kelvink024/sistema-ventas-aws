import { useCallback, useRef, useState } from 'react'

export function useToasts() {
  const [toasts, setToasts] = useState([])
  const contador = useRef(0)

  const mostrar = useCallback((tipo, texto) => {
    contador.current += 1
    const id = contador.current

    setToasts((actuales) => [...actuales, { id, tipo, texto }])
    setTimeout(() => {
      setToasts((actuales) => actuales.filter((t) => t.id !== id))
    }, 4000)
  }, [])

  return { toasts, mostrar }
}
