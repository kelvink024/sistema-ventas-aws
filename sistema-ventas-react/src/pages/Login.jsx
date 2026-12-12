import { RUTAS } from '../routes/rutas'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { useTema } from '../hooks/useTema'
import './Login.css'

function LogoMarca() {
  return (
    <div className="brand-showcase" aria-label="ASP-Commerce Hub">
      <div className="brand-orbita" aria-hidden="true">
        <span className="brand-anillo" />
        <span className="brand-glow" />

        <svg
          className="brand-svg"
          viewBox="0 0 220 190"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="aspGradAzul" x1="35" y1="20" x2="185" y2="165" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="55%" stopColor="#0284c7" />
              <stop offset="100%" stopColor="#14b8a6" />
            </linearGradient>
            <linearGradient id="aspGradBarra" x1="0" y1="90" x2="0" y2="155" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#2dd4bf" />
              <stop offset="100%" stopColor="#0ea5e9" />
            </linearGradient>
          </defs>

          {/* Líneas de circuito laterales */}
          <g className="brand-circuitos" stroke="url(#aspGradAzul)" strokeWidth="2.6" strokeLinecap="round">
            <line x1="110" y1="14" x2="110" y2="30" />
            <circle cx="110" cy="11" r="4.2" fill="#38bdf8" className="brand-nodo n1" />

            <polyline points="82,66 56,66 44,54" />
            <circle cx="41" cy="51" r="4" fill="#2dd4bf" className="brand-nodo n2" />

            <polyline points="70,104 42,104 30,116" />
            <circle cx="27" cy="119" r="4" fill="#38bdf8" className="brand-nodo n3" />

            <polyline points="138,66 164,66 176,54" />
            <circle cx="179" cy="51" r="4" fill="#2dd4bf" className="brand-nodo n2" />

            <polyline points="150,104 178,104 190,116" />
            <circle cx="193" cy="119" r="4" fill="#38bdf8" className="brand-nodo n3" />
          </g>

          {/* Estructura principal de la letra A */}
          <path
            className="brand-letra-a"
            d="M110 28 L52 154 H76 L90 122 H130 L144 154 H168 L110 28 Z"
            stroke="url(#aspGradAzul)"
            strokeWidth="7.5"
            strokeLinejoin="round"
            fill="rgba(56, 189, 248, 0.08)"
          />

          {/* Barras de crecimiento comercial dentro de la A */}
          <g className="brand-barras" fill="url(#aspGradBarra)">
            <rect x="91" y="102" width="8" height="20" rx="2.5" className="b1" />
            <rect x="106" y="88" width="8" height="34" rx="2.5" className="b2" />
            <rect x="121" y="72" width="8" height="50" rx="2.5" className="b3" />
          </g>

          {/* Flecha ascendente de evolución */}
          <path
            className="brand-flecha"
            d="M84 96 L105 78 L116 85 L138 62 M127 61 H139 V73"
            stroke="#38bdf8"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      <div className="brand-wordmark">
        <div className="brand-titulo">
          <span>ASP</span>-COMMERCE
        </div>
        <div className="brand-hub">
          <i />
          <span>HUB</span>
          <i />
        </div>
      </div>
    </div>
  )
}

function Login() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')

  const { login } = useAuth()
  const { esOscuro, alternarTema } = useTema()
  const navigate = useNavigate()

  async function handleSubmit(e) {
    e.preventDefault()

    try {
      setCargando(true)
      setError('')

      await login(username, password)
      navigate(RUTAS.DASHBOARD, { replace: true })
    } catch (err) {
      if (err.response?.status === 401) {
        setError('Usuario o contraseña incorrectos.')
      } else {
        setError('No fue posible iniciar sesión.')
      }
    } finally {
      setCargando(false)
    }
  }

  return (
    <main className="auth-bg">
      <button
        type="button"
        className="auth-tema-btn"
        onClick={alternarTema}
        aria-label={esOscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
      >
        {esOscuro ? (
          <>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="5" />
              <line x1="12" y1="1" x2="12" y2="3" />
              <line x1="12" y1="21" x2="12" y2="23" />
              <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
              <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
              <line x1="1" y1="12" x2="3" y2="12" />
              <line x1="21" y1="12" x2="23" y2="12" />
              <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
              <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
            </svg>
            <span>Modo claro</span>
          </>
        ) : (
          <>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
            <span>Modo oscuro</span>
          </>
        )}
      </button>

      <section className="auth-card">
        {/* Columna izquierda: logo SVG animado sin bordes */}
        <div className="auth-logo">
          <LogoMarca />
        </div>

        {/* Columna derecha: formulario */}
        <div className="auth-form-col">
          <div className="auth-encabezado auth-item d1">
            <h1>
              <span>Bienvenidos a</span>
              <strong>ASP-Commerce Hub</strong>
            </h1>
            <p>Acompañándote a la evolución de tu negocio</p>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="auth-campo auth-item d2">
              <label htmlFor="username">Usuario</label>
              <input
                id="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Ej. admin, gerente, caja1"
                autoComplete="username"
                required
              />
            </div>

            <div className="auth-campo auth-item d3">
              <label htmlFor="password">Contraseña</label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
                required
              />
            </div>

            {error && (
              <p className="auth-error" role="alert">
                {error}
              </p>
            )}

            <div className="auth-item d4">
              <button className="auth-boton" type="submit" disabled={cargando}>
                {cargando ? 'Ingresando...' : 'Iniciar Sesión'}
              </button>
            </div>
          </form>
        </div>
      </section>
    </main>
  )
}

export default Login
