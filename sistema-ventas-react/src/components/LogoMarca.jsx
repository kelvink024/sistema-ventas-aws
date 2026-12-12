import '../pages/Login.css'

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

export default LogoMarca
