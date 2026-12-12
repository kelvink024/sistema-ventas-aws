import { RUTAS } from '../routes/rutas'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'

const UMBRAL_AVISO_MS = 2 * 60 * 1000 // 2 minutos

function formatear(ms) {
  const total = Math.max(0, Math.floor(ms / 1000))
  const min = String(Math.floor(total / 60)).padStart(2, '0')
  const seg = String(total % 60).padStart(2, '0')
  return `${min}:${seg}`
}

function Perfil() {
  const { usuario, logout } = useAuth()
  const navigate = useNavigate()
  const [ahora, setAhora] = useState(() => Date.now())

  // Reloj: actualiza el tiempo restante cada segundo
  useEffect(() => {
    const id = setInterval(() => setAhora(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  const expira = Date.parse(usuario?.expiresAt)
  const sinFecha = Number.isNaN(expira)
  const restante = sinFecha ? 0 : expira - ahora

  function volverAlLogin() {
    logout()
    navigate(RUTAS.LOGIN, { replace: true })
  }

  return (
    <>
      <main className="contenedor">
        <h1>Mi perfil</h1>

        <section className="perfil-card">
          <p><strong>Nombre:</strong> {usuario?.name}</p>
          <p><strong>Correo:</strong> {usuario?.email}</p>
          <p><strong>Rol:</strong> {usuario?.role}</p>
          <p>
            <strong>La sesión expira:</strong>{' '}
            {sinFecha ? 'No disponible' : new Date(expira).toLocaleString('es-NI')}
          </p>
          {!sinFecha && (
            <p>
              <strong>Tiempo restante:</strong>{' '}
              <span className="contador">{formatear(restante)}</span>
            </p>
          )}
        </section>

        {sinFecha && (
          <div className="aviso aviso-alerta">
            No se conoce la expiración de la sesión.
          </div>
        )}

        {!sinFecha && restante <= 0 && (
          <div className="aviso aviso-peligro">
            <p>Su sesión ha expirado. Debe iniciar sesión nuevamente.</p>
            <button className="btn" onClick={volverAlLogin}>
              Ir al login
            </button>
          </div>
        )}

        {!sinFecha && restante > 0 && restante < UMBRAL_AVISO_MS && (
          <div className="aviso aviso-alerta">
            Atención: su sesión vencerá en menos de 2 minutos.
          </div>
        )}

        {!sinFecha && restante >= UMBRAL_AVISO_MS && (
          <div className="aviso aviso-ok">Sesión vigente.</div>
        )}
      </main>
    </>
  )
}

export default Perfil
