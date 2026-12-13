import { useState } from 'react'

function UsuarioForm({
  modo,
  initialData = null,
  rolesDisponibles,
  tiendasDisponibles = [],
  rolBloqueado = false,
  esSuperAdmin = false,
  onSubmit,
  onCancelar,
  guardando = false,
  error = ''
}) {
  const [form, setForm] = useState(() => ({
    name: initialData?.name ?? '',
    username: initialData?.username ?? '',
    email: initialData?.email ?? '',
    role: initialData?.role ?? rolesDisponibles[0].valor,
    tiendaId: initialData?.tiendaId ? String(initialData.tiendaId) : '',
    nombreTienda: '',
    esDemo: false,
    password: ''
  }))
  const [errorLocal, setErrorLocal] = useState('')

  function cambiar(e) {
    const { name, value, type, checked } = e.target
    if (name === 'esDemo') {
      setForm((prev) => ({
        ...prev,
        esDemo: checked,
        role: checked ? 'gerente' : prev.role,
        tiendaId: checked ? '' : prev.tiendaId
      }))
      return
    }
    setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }))
  }

  function enviar(e) {
    e.preventDefault()

    if (modo !== 'password') {
      if (!form.name.trim()) {
        setErrorLocal('El nombre completo es obligatorio.')
        return
      }
      if (!form.username.trim()) {
        setErrorLocal('El nombre de usuario (username) es obligatorio.')
        return
      }
      if (!/^[a-zA-Z0-9._-]+$/.test(form.username.trim())) {
        setErrorLocal('El usuario solo puede contener letras, números, puntos o guiones (sin @ ni espacios).')
        return
      }
    }

    if (modo !== 'editar' && form.password.length < 6) {
      setErrorLocal('La contraseña debe tener al menos 6 caracteres.')
      return
    }

    setErrorLocal('')

    const tiendaIdNum = form.tiendaId ? Number(form.tiendaId) : null

    if (modo === 'password') {
      onSubmit({ password: form.password })
    } else if (modo === 'editar') {
      onSubmit({
        name: form.name.trim(),
        username: form.username.trim().toLowerCase(),
        email: form.email.trim() || null,
        role: form.role,
        tiendaId: esSuperAdmin ? tiendaIdNum : null
      })
    } else {
      onSubmit({
        name: form.name.trim(),
        username: form.username.trim().toLowerCase(),
        email: form.email.trim() || null,
        role: form.role,
        tiendaId: (esSuperAdmin && !form.esDemo) ? tiendaIdNum : null,
        nombreTienda: form.nombreTienda.trim() || null,
        esDemo: form.esDemo,
        password: form.password
      })
    }
  }

  const mensaje = errorLocal || error
  const textos = {
    crear: 'Crear usuario',
    editar: 'Guardar cambios',
    password: 'Restablecer contraseña'
  }

  const creaNuevaTienda =
    modo === 'crear' && esSuperAdmin && form.role === 'admin' && !form.tiendaId

  return (
    <form className="form-producto" onSubmit={enviar}>
      {mensaje && (
        <p className="alerta alerta-error" role="alert">
          {mensaje}
        </p>
      )}

      {modo === 'password' && (
        <p>
          Nueva contraseña para <strong>{initialData?.name}</strong> (@
          {initialData?.username}).
        </p>
      )}

      {modo !== 'password' && (
        <>
          <div className="campo">
            <label htmlFor="name">Nombre completo *</label>
            <input
              id="name"
              name="name"
              value={form.name}
              onChange={cambiar}
              placeholder="Ej. Carlos Mendoza"
              autoFocus
              required
            />
          </div>

          <div className="campo">
            <label htmlFor="username">Usuario para iniciar sesión (username) *</label>
            <input
              id="username"
              name="username"
              type="text"
              value={form.username}
              onChange={cambiar}
              placeholder="Ej. tienda_leon, admin_norte, caja1"
              autoComplete="off"
              required
            />
            <span className="campo-ayuda">
              Sin @ ni dominio. Solo letras, números, punto o guion bajo.
            </span>
          </div>

          <div className="campo">
            <label htmlFor="email">Correo electrónico (opcional)</label>
            <input
              id="email"
              name="email"
              type="email"
              value={form.email}
              onChange={cambiar}
              placeholder="Opcional"
              autoComplete="off"
            />
          </div>

          {modo === 'crear' && (esSuperAdmin || rolesDisponibles.some((r) => r.valor === 'gerente')) && (
            <div
              className="campo"
              style={{
                padding: '12px 14px',
                borderRadius: 10,
                border: '1px solid rgba(56, 189, 248, 0.35)',
                background: 'rgba(14, 165, 233, 0.08)'
              }}
            >
              <label
                htmlFor="esDemo"
                style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', margin: 0 }}
              >
                <input
                  id="esDemo"
                  name="esDemo"
                  type="checkbox"
                  checked={form.esDemo}
                  onChange={cambiar}
                  style={{ width: 18, height: 18 }}
                />
                <span>
                  <strong>Cuenta Demo para cliente (1 hora de duración)</strong>
                </span>
              </label>
              <span className="campo-ayuda" style={{ display: 'block', marginTop: 6 }}>
                Asigna permisos de Gerente (sin acceso a Usuarios), simula todas las operaciones sin guardar datos reales en la base de datos y se desactiva automáticamente al pasar 1 hora.
              </span>
            </div>
          )}

          <div className="campo">
            <label htmlFor="role">Rol *</label>
            <select
              id="role"
              name="role"
              value={form.role}
              onChange={cambiar}
              disabled={rolBloqueado || form.esDemo}
            >
              {rolesDisponibles.map((r) => (
                <option key={r.valor} value={r.valor}>
                  {r.etiqueta}
                </option>
              ))}
            </select>
          </div>

          {esSuperAdmin && !form.esDemo && (
            <div className="campo">
              <label htmlFor="tiendaId">Tienda asignada</label>
              <select
                id="tiendaId"
                name="tiendaId"
                value={form.tiendaId}
                onChange={cambiar}
              >
                {modo === 'crear' && form.role === 'admin' && (
                  <option value="">+ Crear tienda nueva en blanco para este administrador</option>
                )}
                {tiendasDisponibles.map((t) => (
                  <option key={t.id} value={t.id}>
                    #{t.id} · {t.nombre}
                  </option>
                ))}
              </select>
            </div>
          )}

          {creaNuevaTienda && (
            <div className="campo">
              <label htmlFor="nombreTienda">Nombre de la tienda nueva</label>
              <input
                id="nombreTienda"
                name="nombreTienda"
                value={form.nombreTienda}
                onChange={cambiar}
                placeholder={`Ej. Comercial ${form.name || 'Norte'}`}
              />
              <span className="campo-ayuda">
                Se creará un entorno independiente en limpio (0 productos y 0 ventas) para este administrador de tienda.
              </span>
            </div>
          )}
        </>
      )}

      {modo !== 'editar' && (
        <div className="campo">
          <label htmlFor="password">
            {modo === 'password' ? 'Nueva contraseña' : 'Contraseña inicial *'}
          </label>
          <input
            id="password"
            name="password"
            type="password"
            value={form.password}
            onChange={cambiar}
            autoComplete="new-password"
            autoFocus={modo === 'password'}
            required
          />
          <span className="campo-ayuda">Mínimo 6 caracteres.</span>
        </div>
      )}

      <div className="acciones-form">
        <button className="btn" type="submit" disabled={guardando}>
          {guardando ? 'Guardando...' : textos[modo]}
        </button>
        <button
          className="btn-secundario"
          type="button"
          onClick={onCancelar}
          disabled={guardando}
        >
          Cancelar
        </button>
      </div>
    </form>
  )
}

export default UsuarioForm
