import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getMarcas, getRubros, getUnidades } from '../api/catalogosApi'

const MAX_DECIMAL = 99999999.99

const inicial = {
  codigo: '',
  producto: '',
  rubro: '',
  marca: '',
  uMedida: '',
  expira: '',
  costo: '',
  porcentajeGanancia: '',
  precio: '',
  existencia: '0',
  cMayorista: '0',
  pMayorista: '0',
  ve: 'NO'
}

function calcularPorcentaje(costoVal, precioVal) {
  const c = Number(costoVal)
  const p = Number(precioVal)
  if (!Number.isFinite(c) || c <= 0 || !Number.isFinite(p) || p < 0) return ''
  const pct = ((p - c) / c) * 100
  return String(Math.round(pct * 100) / 100)
}

function calcularPrecioDesdePorcentaje(costoVal, pctVal) {
  const c = Number(costoVal)
  const pct = Number(pctVal)
  if (costoVal === '' || pctVal === '' || !Number.isFinite(c) || c < 0 || !Number.isFinite(pct)) {
    return null
  }
  const precio = c * (1 + pct / 100)
  return (Math.round(precio * 100) / 100).toFixed(2)
}

// Convierte los datos de la API (números, fecha con hora) en valores de formulario (texto)
function aFormulario(datos) {
  if (!datos) return inicial

  const costoStr = String(datos.costo ?? '')
  const precioStr = String(datos.precio ?? '')

  return {
    codigo: datos.codigo ?? '',
    producto: datos.producto ?? '',
    rubro: datos.rubro ?? '',
    marca: datos.marca ?? '',
    uMedida: datos.uMedida ?? '',
    expira: datos.expira ? String(datos.expira).slice(0, 10) : '',
    costo: costoStr,
    porcentajeGanancia: calcularPorcentaje(costoStr, precioStr),
    precio: precioStr,
    existencia: String(datos.existencia ?? 0),
    cMayorista: String(datos.cMayorista ?? 0),
    pMayorista: String(datos.pMayorista ?? 0),
    ve: datos.ve ?? 'NO'
  }
}

// Valida con las mismas reglas que el backend (DTO de la API)
function validar(f) {
  if (!f.codigo.trim()) return 'El código es obligatorio.'
  if (!f.producto.trim()) return 'El nombre del producto es obligatorio.'

  const decimales = [
    ['costo', 'El costo'],
    ['precio', 'El precio'],
    ['pMayorista', 'El precio mayorista']
  ]
  for (const [campo, nombre] of decimales) {
    const n = Number(f[campo])
    if (f[campo] === '' || Number.isNaN(n) || n < 0 || n > MAX_DECIMAL) {
      return `${nombre} debe ser un número entre 0 y 99,999,999.99.`
    }
  }

  const enteros = [
    ['existencia', 'La existencia'],
    ['cMayorista', 'La cantidad mayorista']
  ]
  for (const [campo, nombre] of enteros) {
    const n = Number(f[campo])
    if (f[campo] === '' || !Number.isInteger(n) || n < 0) {
      return `${nombre} debe ser un número entero mayor o igual a 0.`
    }
  }

  return ''
}

// Convierte los valores del formulario (texto) al formato que espera la API
function aPayload(f) {
  return {
    codigo: f.codigo.trim(),
    producto: f.producto.trim(),
    rubro: f.rubro.trim() || 'DEFAULT',
    marca: f.marca.trim() || 'DEFAULT',
    uMedida: f.uMedida.trim() || 'DEFAULT',
    expira: f.expira || null,
    costo: Number(f.costo),
    precio: Number(f.precio),
    existencia: Number(f.existencia),
    cMayorista: Number(f.cMayorista),
    pMayorista: Number(f.pMayorista),
    ve: f.ve
  }
}

function ProductoForm({
  initialData = null,
  onSubmit,
  submitText = 'Guardar',
  guardando = false,
  onCancelar = null,
  error: errorExterno = ''
}) {
  const [form, setForm] = useState(() => aFormulario(initialData))
  const [rubros, setRubros] = useState([])
  const [marcas, setMarcas] = useState([])
  const [unidades, setUnidades] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    async function cargarCatalogos() {
      try {
        const [r, m, u] = await Promise.all([
          getRubros(),
          getMarcas(),
          getUnidades()
        ])
        setRubros(r)
        setMarcas(m)
        setUnidades(u)
      } catch {
        setError('No fue posible cargar las sugerencias. Puede escribir los valores manualmente.')
      }
    }

    cargarCatalogos()
  }, [])

  function cambiar(event) {
    const { name, value } = event.target

    setForm((prev) => {
      const siguiente = { ...prev, [name]: value }

      if (name === 'costo') {
        if (prev.porcentajeGanancia !== '') {
          const nuevoPrecio = calcularPrecioDesdePorcentaje(value, prev.porcentajeGanancia)
          if (nuevoPrecio !== null) siguiente.precio = nuevoPrecio
        } else if (prev.precio !== '') {
          siguiente.porcentajeGanancia = calcularPorcentaje(value, prev.precio)
        }
      } else if (name === 'porcentajeGanancia') {
        const nuevoPrecio = calcularPrecioDesdePorcentaje(prev.costo, value)
        if (nuevoPrecio !== null) siguiente.precio = nuevoPrecio
      } else if (name === 'precio') {
        siguiente.porcentajeGanancia = calcularPorcentaje(prev.costo, value)
      }

      return siguiente
    })
  }

  function enviar(event) {
    event.preventDefault()

    const mensaje = validar(form)
    if (mensaje) {
      setError(mensaje)
      return
    }

    setError('')
    onSubmit(aPayload(form))
  }

  const costoNum = Number(form.costo) || 0
  const precioNum = Number(form.precio) || 0
  const gananciaUnidad = precioNum - costoNum

  return (
    <form className="form-producto" onSubmit={enviar}>
      {(error || errorExterno) && (
        <p className="alerta alerta-error" role="alert">
          {error || errorExterno}
        </p>
      )}

      <div className="fila">
        <div className="campo">
          <label htmlFor="codigo">Código</label>
          <input id="codigo" name="codigo" value={form.codigo} onChange={cambiar} required />
        </div>
        <div className="campo">
          <label htmlFor="producto">Producto</label>
          <input id="producto" name="producto" value={form.producto} onChange={cambiar} required />
        </div>
      </div>

      <div className="fila">
        <div className="campo">
          <label htmlFor="rubro">Rubro</label>
          <input id="rubro" name="rubro" list="lista-rubros" value={form.rubro} onChange={cambiar} placeholder="Elija o escriba uno nuevo" />
          <datalist id="lista-rubros">
            {rubros.map((x) => <option key={x.id} value={x.nombre} />)}
          </datalist>
        </div>
        <div className="campo">
          <label htmlFor="marca">Marca</label>
          <input id="marca" name="marca" list="lista-marcas" value={form.marca} onChange={cambiar} placeholder="Elija o escriba una nueva" />
          <datalist id="lista-marcas">
            {marcas.map((x) => <option key={x.id} value={x.nombre} />)}
          </datalist>
        </div>
      </div>

      <div className="fila">
        <div className="campo">
          <label htmlFor="uMedida">Unidad de medida</label>
          <input id="uMedida" name="uMedida" list="lista-unidades" value={form.uMedida} onChange={cambiar} placeholder="Ej.: UND, LB" />
          <datalist id="lista-unidades">
            {unidades.map((x) => <option key={x.id} value={x.nombre} />)}
          </datalist>
        </div>
        <div className="campo">
          <label htmlFor="expira">Fecha de vencimiento (opcional)</label>
          <input id="expira" name="expira" type="date" value={form.expira} onChange={cambiar} />
        </div>
      </div>

      <div className="fila">
        <div className="campo">
          <label htmlFor="costo">Costo (C$)</label>
          <input id="costo" name="costo" type="number" min="0" step="0.01" value={form.costo} onChange={cambiar} required />
        </div>
        <div className="campo">
          <label htmlFor="porcentajeGanancia">Porcentaje de ganancia (%)</label>
          <input
            id="porcentajeGanancia"
            name="porcentajeGanancia"
            type="number"
            step="0.01"
            placeholder="Ej.: 25"
            value={form.porcentajeGanancia}
            onChange={cambiar}
          />
          <small className="campo-ayuda">
            Ganancia por unidad:{' '}
            <strong style={{ color: gananciaUnidad >= 0 ? 'var(--exito)' : 'var(--peligro)' }}>
              C$ {gananciaUnidad.toFixed(2)}
            </strong>
          </small>
        </div>
        <div className="campo">
          <label htmlFor="precio">Precio de venta (C$)</label>
          <input id="precio" name="precio" type="number" min="0" step="0.01" value={form.precio} onChange={cambiar} required />
        </div>
      </div>

      <div className="fila">
        <div className="campo">
          <label htmlFor="existencia">Existencia</label>
          <input id="existencia" name="existencia" type="number" min="0" step="1" value={form.existencia} onChange={cambiar} required />
        </div>
        <div className="campo">
          <label htmlFor="cMayorista">Cantidad para precio mayorista</label>
          <input id="cMayorista" name="cMayorista" type="number" min="0" step="1" value={form.cMayorista} onChange={cambiar} />
        </div>
      </div>

      <div className="fila">
        <div className="campo">
          <label htmlFor="pMayorista">Precio mayorista (C$)</label>
          <input id="pMayorista" name="pMayorista" type="number" min="0" step="0.01" value={form.pMayorista} onChange={cambiar} />
        </div>
      </div>

      <div className="acciones-form">
        <button className="btn" type="submit" disabled={guardando}>
          {guardando ? 'Guardando...' : submitText}
        </button>
        {onCancelar ? (
          <button
            className="btn-secundario"
            type="button"
            onClick={onCancelar}
            disabled={guardando}
          >
            Cancelar
          </button>
        ) : (
          <Link className="btn-secundario" to="/productos">Cancelar</Link>
        )}
      </div>
    </form>
  )
}

export default ProductoForm
