import pkg from '../../package.json'
import LogoMarca from '../components/LogoMarca'

const INFO_SOPORTE = {
  sistema: 'ASP-Commerce Hub (POS)',
  version: pkg.version === '0.0.0' ? '1.0.0' : pkg.version,
  compilacion: 'Diciembre 2026',
  desarrollador: 'Kelvin O. Mayorga',
  whatsappNumero: '50588888888',
  correoSoporte: 'soporte@aspcommerce.com'
}

function AcercaDe() {
  const mensajeWhatsApp = `Hola, necesito soporte técnico con ${INFO_SOPORTE.sistema} v${INFO_SOPORTE.version}.`
  const urlWhatsApp = `https://wa.me/${INFO_SOPORTE.whatsappNumero}?text=${encodeURIComponent(mensajeWhatsApp)}`
  const urlCorreo = `mailto:${INFO_SOPORTE.correoSoporte}?subject=${encodeURIComponent(
    `Soporte Técnico - ${INFO_SOPORTE.sistema} v${INFO_SOPORTE.version}`
  )}`

  return (
    <main className="contenedor">
      <h1>Acerca del sistema</h1>

      <section
        className="perfil-card"
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          paddingTop: 28,
          paddingBottom: 28
        }}
      >
        <LogoMarca />
        <p style={{ marginTop: 14, opacity: 0.85, maxWidth: 480 }}>
          Acompañándote a la evolución de tu negocio — Plataforma integral de punto de venta,
          inventario y gestión multi-tienda.
        </p>
      </section>

      <section className="perfil-card" style={{ marginTop: 16 }}>
        <h2 style={{ marginTop: 0, fontSize: '1.15rem' }}>Información del software</h2>
        <p><strong>Sistema:</strong> {INFO_SOPORTE.sistema}</p>
        <p><strong>Versión del software:</strong> v{INFO_SOPORTE.version}</p>
        <p><strong>Fecha de compilación:</strong> {INFO_SOPORTE.compilacion}</p>
        <p>
          <strong>Entorno:</strong>{' '}
          {import.meta.env.MODE === 'production' ? 'Producción (AWS Cloud)' : 'Desarrollo'}
        </p>
        <p><strong>Desarrollado por:</strong> {INFO_SOPORTE.desarrollador}</p>
      </section>

      <section className="perfil-card" style={{ marginTop: 16 }}>
        <h2 style={{ marginTop: 0, fontSize: '1.15rem' }}>Soporte técnico</h2>
        <p>
          Si presentas algún inconveniente con ventas, inventario, apertura de caja o acceso al sistema,
          comunícate directamente por cualquiera de estos canales:
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 14 }}>
          <a
            href={urlWhatsApp}
            target="_blank"
            rel="noopener noreferrer"
            className="btn"
            style={{ textDecoration: 'none' }}
          >
            Contactar por WhatsApp
          </a>

          <a
            href={urlCorreo}
            className="btn"
            style={{ textDecoration: 'none' }}
          >
            Enviar correo ({INFO_SOPORTE.correoSoporte})
          </a>
        </div>
      </section>
    </main>
  )
}

export default AcercaDe
