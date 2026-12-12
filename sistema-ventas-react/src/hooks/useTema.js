import { useEffect, useState } from 'react'

const CLAVE_TEMA = 'temaApp'

export function aplicarTemaInicial() {
  const guardado = localStorage.getItem(CLAVE_TEMA)
  const tema = guardado === 'oscuro' ? 'oscuro' : 'claro'
  document.documentElement.setAttribute('data-tema', tema)
  return tema
}

export function useTema() {
  const [tema, setTema] = useState(() => {
    const actual = document.documentElement.getAttribute('data-tema')
    if (actual === 'oscuro' || actual === 'claro') return actual
    return aplicarTemaInicial()
  })

  useEffect(() => {
    document.documentElement.setAttribute('data-tema', tema)
    localStorage.setItem(CLAVE_TEMA, tema)
  }, [tema])

  function alternarTema() {
    setTema((prev) => (prev === 'oscuro' ? 'claro' : 'oscuro'))
  }

  return { tema, esOscuro: tema === 'oscuro', alternarTema }
}
