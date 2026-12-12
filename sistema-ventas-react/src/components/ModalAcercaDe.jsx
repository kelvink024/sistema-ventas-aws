import { useEffect } from 'react'
import pkg from '../../package.json'
import LogoMarca from './LogoMarca'

const INFO_SOPORTE = {
  sistema: 'ASP-Commerce Hub (POS)',
  version: pkg.version === '0.0.0' ? '1.0.0' : pkg.version,
  compilacion: 'Diciembre 2026',
  desarrollador: 'Ing. Kelvin O. Mayorga',
  whatsappNumero: '50584906011',
  correoSoporte: 'kelvin.024.mayorga@outlook.com'
}

function ModalAcercaDe({ abierto, onCerrar }) {
  useEffect(() => {
    if (!abierto) return
    function manejarTecla(e) {
      if (e.key === 'Escape') onCerrar()
    }
    window.addEventListener('keydown', manejarTecla)
    return () => window.removeEventListener('keydown', manejarTecla)
  }, [abierto, onCerrar])

  if (!abierto) return null

  const mensajeWhatsApp = `Hola, necesito soporte técnico con ${INFO_SOPORTE.sistema} v${INFO_SOPORTE.version}.`
  const urlWhatsApp = `https://wa.me/${INFO_SOPORTE.whatsappNumero}?text=${encodeURIComponent(mensajeWhatsApp)}`
  const urlCorreo = `mailto:${INFO_SOPORTE.correoSoporte}?subject=${encodeURIComponent(
    `Soporte Técnico - ${INFO_SOPORTE.sistema} v${INFO_SOPORTE.version}`
  )}`

  return (
    <div
      onClick={onCerrar}
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-acerca-de"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        backgroundColor: 'rgba(2, 6, 23, 0.72)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16
      }}
    >
      <div
        className="perfil-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 480,
          maxHeight: '90vh',
          overflowY: 'auto',
          position: 'relative',
          padding: '28px 24px 24px',
          borderRadius: 16,
          boxShadow: '0 24px 48px rgba(0, 0, 0, 0.45)'
        }}
      >
        <button
          type="button"
          onClick={onCerrar}
          aria-label="Cerrar ventana"
          title="Cerrar"
          style={{
            position: 'absolute',
            top: 14,
            right: 14,
            width: 34,
            height: 34,
            borderRadius: '50%',
            border: '1px solid rgba(148, 163, 184, 0.3)',
            background: 'transparent',
            color: 'inherit',
            fontSize: '1.15rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          ✕
        </button>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
          <LogoMarca />

          <h2 id="titulo-acerca-de" style={{ margin: '14px 0 4px', fontSize: '1.2rem' }}>
            {INFO_SOPORTE.sistema}
          </h2>
          <span
            style={{
              display: 'inline-block',
              padding: '3px 12px',
              borderRadius: 999,
              fontSize: '0.82rem',
              fontWeight: 700,
              background: 'rgba(14, 165, 233, 0.16)',
              color: '#38bdf8'
            }}
          >
            Versión {INFO_SOPORTE.version} · {INFO_SOPORTE.compilacion}
          </span>
        </div>

        <hr style={{ margin: '18px 0', border: 0, borderTop: '1px solid rgba(148, 163, 184, 0.2)' }} />

        <div style={{ fontSize: '0.92rem', lineHeight: 1.6 }}>
          <p style={{ margin: '4px 0' }}>
            <strong>Entorno:</strong>{' '}
            {import.meta.env.MODE === 'production' ? 'Producción (AWS Cloud)' : 'Desarrollo'}
          </p>
          <p style={{ margin: '4px 0' }}>
            <strong>Desarrollado por:</strong> {INFO_SOPORTE.desarrollador}
          </p>
          <p style={{ margin: '12px 0 0', opacity: 0.85 }}>
            ¿Necesitas asistencia técnica con ventas, inventario o caja? Contáctanos directamente:
          </p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 16 }}>
          <a
            href={urlWhatsApp}
            target="_blank"
            rel="noopener noreferrer"
            className="btn"
            style={{ textDecoration: 'none', textAlign: 'center', justifyContent: 'center' }}
          >
            Contactar por WhatsApp
          </a>

          <a
            href={urlCorreo}
            className="btn"
            style={{ textDecoration: 'none', textAlign: 'center', justifyContent: 'center' }}
          >
            Enviar correo ({INFO_SOPORTE.correoSoporte})
          </a>
        </div>
      </div>
    </div>
  )
}

export default ModalAcercaDe
