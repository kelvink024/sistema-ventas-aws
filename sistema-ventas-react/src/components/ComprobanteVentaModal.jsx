import { useEffect } from 'react'
import { resolverLogoUrl } from '../api/tiendaApi'
import { useAuth } from '../auth/useAuth'

function formatearFecha(valor) {
  if (!valor) return ''
  const fecha = new Date(valor)
  if (Number.isNaN(fecha.getTime())) return String(valor)
  return fecha.toLocaleString('es-NI', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
}

function escaparHtml(texto) {
  return String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function imprimirComprobanteEnIframe(venta, esTicket80, tienda) {
  const detalles = venta.detalles ?? []
  const totalUnidades = detalles.reduce((s, d) => s + Number(d.cantidad || 0), 0)

  const nombreTienda = tienda?.nombre || 'ASP-Commerce Hub'
  const rucTienda = tienda?.ruc ? `RUC: ${tienda.ruc}` : ''
  const dirTienda = tienda?.direccion || 'León, Nicaragua'
  const telTienda = tienda?.telefono ? `Tel: ${tienda.telefono}` : ''
  const pieTienda = tienda?.mensajePie || '¡Gracias por su preferencia!'
  const logoSrc = resolverLogoUrl(tienda?.logoUrl)

  const filasHtml = detalles
    .map(
      (d) => `
      <tr>
        ${esTicket80 ? '' : `<td>${escaparHtml(d.codigo)}</td>`}
        <td>
          <strong>${escaparHtml(d.producto)}</strong>
          ${esTicket80 ? `<div class="sub-cod">${escaparHtml(d.codigo)}</div>` : ''}
        </td>
        <td class="num">${Number(d.cantidad)}</td>
        <td class="num">C$ ${Number(d.precioUnitario).toFixed(2)}</td>
        <td class="num"><strong>C$ ${Number(d.importe).toFixed(2)}</strong></td>
      </tr>`
    )
    .join('')

  const htmlDocumento = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>${escaparHtml(venta.codigoDocumento)}</title>
  <style>
    @page {
      size: ${esTicket80 ? '80mm auto' : 'auto'};
      margin: ${esTicket80 ? '2mm' : '12mm'};
    }
    * { box-sizing: border-box; }
    body {
      margin: 0 auto;
      padding: ${esTicket80 ? '2mm' : '0'};
      width: ${esTicket80 ? '74mm' : '100%'};
      max-width: ${esTicket80 ? '74mm' : '760px'};
      font-family: ${esTicket80 ? "'Courier New', Courier, monospace" : "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"};
      font-size: ${esTicket80 ? '11px' : '13px'};
      color: #000000;
      background: #ffffff;
    }
    .cabecera {
      display: flex;
      flex-direction: ${esTicket80 ? 'column' : 'row'};
      justify-content: space-between;
      align-items: ${esTicket80 ? 'center' : 'flex-start'};
      text-align: ${esTicket80 ? 'center' : 'left'};
      border-bottom: ${esTicket80 ? '1px dashed #000' : '2px solid #0f4c81'};
      padding-bottom: 8px;
      margin-bottom: 10px;
      gap: 6px;
    }
    .marca-bloque {
      display: flex;
      flex-direction: ${esTicket80 ? 'column' : 'row'};
      align-items: ${esTicket80 ? 'center' : 'center'};
      gap: ${esTicket80 ? '4px' : '12px'};
    }
    .logo-factura {
      max-height: ${esTicket80 ? '48px' : '64px'};
      max-width: ${esTicket80 ? '140px' : '160px'};
      object-fit: contain;
    }
    .empresa {
      font-size: ${esTicket80 ? '15px' : '20px'};
      font-weight: 800;
      letter-spacing: 0.03em;
    }
    .sub {
      font-size: ${esTicket80 ? '10px' : '12px'};
      color: #333;
      line-height: 1.35;
    }
    .folio {
      text-align: ${esTicket80 ? 'center' : 'right'};
    }
    .folio strong {
      font-size: ${esTicket80 ? '12px' : '15px'};
    }
    .datos {
      display: grid;
      grid-template-columns: ${esTicket80 ? '1fr' : '1fr 1fr'};
      gap: ${esTicket80 ? '3px' : '6px 16px'};
      padding: ${esTicket80 ? '6px 0' : '10px 12px'};
      border: ${esTicket80 ? 'none' : '1px solid #cbd5e1'};
      border-bottom: ${esTicket80 ? '1px dashed #000' : '1px solid #cbd5e1'};
      border-radius: ${esTicket80 ? '0' : '6px'};
      margin-bottom: 10px;
    }
    .datos div {
      display: flex;
      justify-content: space-between;
      gap: 8px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 10px;
    }
    th {
      text-align: left;
      padding: ${esTicket80 ? '4px 2px' : '7px 6px'};
      border-top: ${esTicket80 ? '1px dashed #000' : '1px solid #0f4c81'};
      border-bottom: ${esTicket80 ? '1px dashed #000' : '1px solid #0f4c81'};
      font-size: ${esTicket80 ? '10px' : '12px'};
    }
    td {
      padding: ${esTicket80 ? '4px 2px' : '7px 6px'};
      border-bottom: 1px dotted #94a3b8;
      vertical-align: top;
    }
    .sub-cod {
      font-size: 9.5px;
      color: #444;
    }
    .num {
      text-align: right;
      white-space: nowrap;
    }
    .totales {
      border-top: ${esTicket80 ? '1px dashed #000' : '1.5px solid #0f4c81'};
      padding-top: 8px;
      display: grid;
      gap: 4px;
    }
    .totales div {
      display: flex;
      justify-content: space-between;
    }
    .total-final {
      font-size: ${esTicket80 ? '14px' : '17px'};
      font-weight: 800;
      padding-top: 4px;
      border-top: ${esTicket80 ? '1px dashed #000' : '1px solid #cbd5e1'};
    }
    .pie {
      margin-top: 14px;
      padding-top: 8px;
      border-top: 1px dashed #000;
      text-align: center;
      font-size: ${esTicket80 ? '10px' : '11.5px'};
    }
    .pie p { margin: 0 0 3px; font-weight: 700; }
  </style>
</head>
<body>
  <div class="cabecera">
    <div class="marca-bloque">
      ${logoSrc ? `<img src="${escaparHtml(logoSrc)}" alt="Logo" class="logo-factura" />` : ''}
      <div>
        <div class="empresa">${escaparHtml(nombreTienda)}</div>
        ${rucTienda ? `<div class="sub">${escaparHtml(rucTienda)}</div>` : ''}
        <div class="sub">${escaparHtml(dirTienda)}${telTienda ? ` · ${escaparHtml(telTienda)}` : ''}</div>
      </div>
    </div>
    <div class="folio">
      <div class="sub">Comprobante de Venta</div>
      <strong>${escaparHtml(venta.codigoDocumento)}</strong>
    </div>
  </div>

  <div class="datos">
    <div><span>Comprador:</span><strong>${escaparHtml(venta.entidadNombre || 'PUBLICO GENERAL')}</strong></div>
    <div><span>Fecha:</span><strong>${escaparHtml(formatearFecha(venta.createdAt))}</strong></div>
    <div><span>Vendedor:</span><strong>${escaparHtml(venta.vendedor)}</strong></div>
    <div><span>Pago:</span><strong>${escaparHtml(venta.metodoPago)}</strong></div>
  </div>

  <table>
    <thead>
      <tr>
        ${esTicket80 ? '' : '<th>Código</th>'}
        <th>Producto</th>
        <th class="num">Cant.</th>
        <th class="num">P. Unit</th>
        <th class="num">Importe</th>
      </tr>
    </thead>
    <tbody>
      ${filasHtml}
    </tbody>
  </table>

  <div class="totales">
    <div>
      <span>Subtotal (${totalUnidades} und.):</span>
      <strong>C$ ${Number(venta.subtotal).toFixed(2)}</strong>
    </div>
    <div>
      <span>Descuento:</span>
      <strong>-C$ ${Number(venta.descuento).toFixed(2)}</strong>
    </div>
    <div class="total-final">
      <span>TOTAL PAGADO:</span>
      <span>C$ ${Number(venta.total).toFixed(2)}</span>
    </div>
  </div>

  <div class="pie">
    <p>${escaparHtml(pieTienda)}</p>
    <div>Conserve este comprobante para cualquier reclamo o cambio.</div>
  </div>
</body>
</html>`

  const iframe = document.createElement('iframe')
  iframe.style.position = 'fixed'
  iframe.style.right = '0'
  iframe.style.bottom = '0'
  iframe.style.width = '0'
  iframe.style.height = '0'
  iframe.style.border = '0'
  document.body.appendChild(iframe)

  const doc = iframe.contentWindow.document
  doc.open()
  doc.write(htmlDocumento)
  doc.close()

  iframe.onload = () => {
    iframe.contentWindow.focus()
    iframe.contentWindow.print()
    setTimeout(() => {
      document.body.removeChild(iframe)
    }, 1000)
  }
}

function ComprobanteVentaModal({
  venta,
  cargando = false,
  recienCreada = false,
  puedeAnular = false,
  anulando = false,
  onAnular,
  onCerrar
}) {
  const { tienda } = useAuth()

  useEffect(() => {
    if (!venta && !cargando) return

    function alPulsar(e) {
      if (e.key === 'Escape' && !cargando) onCerrar()
    }

    document.addEventListener('keydown', alPulsar)
    const previo = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.removeEventListener('keydown', alPulsar)
      document.body.style.overflow = previo
    }
  }, [venta, cargando, onCerrar])

  if (!venta && !cargando) return null

  function clicEnFondo(e) {
    if (e.target === e.currentTarget && !cargando) {
      onCerrar()
    }
  }

  const totalUnidades = (venta?.detalles ?? []).reduce(
    (s, d) => s + Number(d.cantidad || 0),
    0
  )

  const logoSrc = resolverLogoUrl(tienda?.logoUrl)
  const nombreTienda = tienda?.nombre || 'ASP-Commerce Hub'
  const subtituloTienda = [
    tienda?.ruc ? `RUC: ${tienda.ruc}` : '',
    tienda?.direccion || 'León, Nicaragua',
    tienda?.telefono ? `Tel: ${tienda.telefono}` : ''
  ]
    .filter(Boolean)
    .join(' · ')

  const esAnulada = String(venta?.estado || '').toUpperCase() === 'ANULADA'

  return (
    <div className="modal-fondo" onMouseDown={clicEnFondo}>
      <div
        className={`modal${recienCreada ? ' modal-comprobante-doble' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-titulo-venta"
      >
        <div className="modal-cabecera">
          <h2 id="modal-titulo-venta">
            {venta
              ? `Factura generada · ${venta.codigoDocumento}`
              : 'Cargando comprobante...'}
          </h2>
          <button
            type="button"
            className="modal-cerrar"
            onClick={onCerrar}
            disabled={cargando}
            aria-label="Cerrar"
          >
            ×
          </button>
        </div>

        <div className="modal-cuerpo">
          {cargando || !venta ? (
            <p className="mensaje" style={{ margin: '24px auto' }}>
              Cargando detalle de la venta...
            </p>
          ) : (
            <div className={recienCreada ? 'modal-venta-split' : ''}>
              {recienCreada && (
                <aside className="panel-carrito-exito">
                  <div className="carrito-circulo-animado" aria-hidden="true">
                    <svg
                      width="46"
                      height="46"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <circle cx="9" cy="21" r="1.5" />
                      <circle cx="20" cy="21" r="1.5" />
                      <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                      <polyline points="11 10 13.5 12.5 18 8" />
                    </svg>
                  </div>

                  <span className="carrito-badge-ok">Operación completada</span>
                  <h3>¡Compra realizada con éxito!</h3>
                  <p>
                    El inventario fue actualizado y la factura quedó registrada en el sistema.
                  </p>

                  <div className="carrito-resumen-caja">
                    <div>
                      <span>N.º Factura</span>
                      <strong>{venta.codigoDocumento}</strong>
                    </div>
                    <div>
                      <span>Método</span>
                      <strong>{venta.metodoPago}</strong>
                    </div>
                    <div className="carrito-resumen-total">
                      <span>Total pagado</span>
                      <strong>C$ {Number(venta.total).toFixed(2)}</strong>
                    </div>
                  </div>
                </aside>
              )}

              <div className="comprobante-venta">
                <div className="comprobante-cabecera">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    {logoSrc && (
                      <img
                        src={logoSrc}
                        alt={nombreTienda}
                        style={{ maxHeight: 48, maxWidth: 110, objectFit: 'contain' }}
                      />
                    )}
                    <div>
                      <strong>{nombreTienda}</strong>
                      <p>{subtituloTienda}</p>
                    </div>
                  </div>
                  <div className="comprobante-folio">
                    <span>Documento</span>
                    <strong>{venta.codigoDocumento}</strong>
                  </div>
                </div>

                <div className="comprobante-datos">
                  <div>
                    <small>Comprador</small>
                    <strong>{venta.entidadNombre || 'PUBLICO GENERAL'}</strong>
                  </div>
                  <div>
                    <small>Fecha y hora</small>
                    <strong>{formatearFecha(venta.createdAt)}</strong>
                  </div>
                  <div>
                    <small>Vendedor</small>
                    <strong>{venta.vendedor}</strong>
                  </div>
                  <div>
                    <small>Método de pago</small>
                    <strong>{venta.metodoPago}</strong>
                  </div>
                </div>

                <table className="tabla-datos comprobante-tabla">
                  <thead>
                    <tr>
                      <th>Código</th>
                      <th>Producto</th>
                      <th className="num">Cant.</th>
                      <th className="num">P. Unit.</th>
                      <th className="num">Importe</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(venta.detalles ?? []).map((d, idx) => (
                      <tr key={`${d.productoId}-${idx}`}>
                        <td>{d.codigo}</td>
                        <td>{d.producto}</td>
                        <td className="num">{d.cantidad}</td>
                        <td className="num">C$ {Number(d.precioUnitario).toFixed(2)}</td>
                        <td className="num">C$ {Number(d.importe).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="comprobante-totales">
                  <div>
                    <span>Artículos ({totalUnidades} und.) · Subtotal:</span>
                    <strong>C$ {Number(venta.subtotal).toFixed(2)}</strong>
                  </div>
                  <div>
                    <span>Descuento:</span>
                    <strong>-C$ {Number(venta.descuento).toFixed(2)}</strong>
                  </div>
                  <div className="comprobante-total-final">
                    <span>Total pagado:</span>
                    <strong>C$ {Number(venta.total).toFixed(2)}</strong>
                  </div>
                </div>

                <div
                  className="acciones-form"
                  style={{ justifyContent: 'flex-end', marginTop: 14, flexWrap: 'wrap' }}
                >
                  {puedeAnular && !esAnulada && onAnular && (
                    <button
                      type="button"
                      className="btn-danger-sm"
                      disabled={anulando}
                      onClick={() => onAnular(venta)}
                    >
                      {anulando ? 'Anulando...' : 'Anular factura'}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-secundario"
                    onClick={() => imprimirComprobanteEnIframe(venta, true, tienda)}
                  >
                    Ticket 80 mm
                  </button>
                  <button
                    type="button"
                    className="btn-secundario"
                    onClick={() => imprimirComprobanteEnIframe(venta, false, tienda)}
                  >
                    Imprimir factura
                  </button>
                  <button type="button" className="btn" onClick={onCerrar}>
                    {recienCreada ? 'Nueva venta' : 'Cerrar'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default ComprobanteVentaModal
