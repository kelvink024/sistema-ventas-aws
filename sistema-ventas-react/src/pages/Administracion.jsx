
function Administracion() {
  return (
    <>
      <main className="contenedor">
        <h1>Administración</h1>
        <p>Sección exclusiva del rol <strong>admin</strong>.</p>

        <table className="tabla-roles">
          <thead>
            <tr>
              <th>Acción</th>
              <th>admin</th>
              <th>gerente</th>
              <th>cliente</th>
            </tr>
          </thead>
          <tbody>
            <tr><td>Consultar productos</td><td>Sí</td><td>Sí</td><td>Sí</td></tr>
            <tr><td>Registrar producto</td><td>Sí</td><td>Sí</td><td>No</td></tr>
            <tr><td>Editar producto</td><td>Sí</td><td>Sí</td><td>No</td></tr>
            <tr><td>Eliminar producto</td><td>Sí</td><td>No</td><td>No</td></tr>
            <tr><td>Gestionar usuarios</td><td>Todos los roles</td><td>Solo sus clientes</td><td>No</td></tr>
          </tbody>
        </table>
      </main>
    </>
  )
}

export default Administracion
