using Dapper;
using MySqlConnector;
using SistemaVentas.Api.DTOs;

namespace SistemaVentas.Api.Services;

public class UserService : IUserService
{
    private static readonly string[] RolesValidos = { "superadmin", "admin", "gerente", "cliente" };
    private readonly string _connectionString;

    private const string SelectDto = """
        SELECT u.id AS Id, u.name AS Name, u.username AS Username, u.email AS Email,
               u.role AS Role, u.tienda_id AS TiendaId,
               t.nombre AS TiendaNombre,
               IFNULL(u.is_active, 0) AS IsActive,
               IFNULL(u.status, '') AS Status,
               IFNULL(u.es_demo, 0) AS EsDemo,
               u.expira_en AS ExpiraEn,
               u.manager_id AS ManagerId, m.name AS ManagerName,
               u.created_at AS CreatedAt
        FROM users u
        LEFT JOIN users m ON m.id = u.manager_id
        LEFT JOIN tiendas t ON t.id = u.tienda_id
        """;

    public UserService(IConfiguration config)
    {
        _connectionString = config.GetConnectionString("Default")
            ?? throw new InvalidOperationException("No existe la cadena de conexión Default.");
    }

    private static bool PuedeVer(Actor actor, UserDto objetivo)
    {
        if (actor.Role == "superadmin") return true;
        if (objetivo.TiendaId != actor.TiendaId) return false;

        if (actor.Role == "admin")
            return objetivo.Role is "admin" or "gerente" or "cliente";

        if (actor.Role == "gerente")
            return objetivo.Role == "cliente";

        return false;
    }

    private static bool PuedeGestionarUsuarios(Actor actor) =>
        actor.Role is "superadmin" or "admin" or "gerente";

    private static UserOpResult<T> NoEncontrado<T>() =>
        UserOpResult<T>.Fail(UserOpStatus.NotFound, "Usuario no encontrado.");

    private static UserOpResult<T> SinPermiso<T>(string mensaje) =>
        UserOpResult<T>.Fail(UserOpStatus.Forbidden, mensaje);

    private static Task<UserDto?> ObtenerAsync(MySqlConnection conn, long id) =>
        conn.QueryFirstOrDefaultAsync<UserDto>(SelectDto + " WHERE u.id = @id;", new { id });

    private static Task AuditarAsync(
        MySqlConnection conn, MySqlTransaction tx,
        long objetivoId, long realizadoPor, string accion, string? detalles) =>
        conn.ExecuteAsync(
            """
            INSERT INTO user_audits
              (target_user_id, performed_by_user_id, action, details)
            VALUES (@objetivoId, @realizadoPor, @accion, @detalles);
            """,
            new { objetivoId, realizadoPor, accion, detalles }, tx);

    public async Task<UserOpResult<IEnumerable<UserDto>>> ListAsync(Actor actor)
    {
        if (!PuedeGestionarUsuarios(actor))
            return SinPermiso<IEnumerable<UserDto>>("No tiene permiso para ver usuarios.");

        using var conn = new MySqlConnection(_connectionString);

        IEnumerable<UserDto> lista = actor.Role switch
        {
            "superadmin" => await conn.QueryAsync<UserDto>(SelectDto + " ORDER BY u.tienda_id, u.id;"),
            "admin" => await conn.QueryAsync<UserDto>(
                SelectDto + " WHERE u.tienda_id = @tiendaId AND u.role <> 'superadmin' ORDER BY u.id;",
                new { tiendaId = actor.TiendaId }),
            _ => await conn.QueryAsync<UserDto>(
                SelectDto + " WHERE u.tienda_id = @tiendaId AND u.role = 'cliente' ORDER BY u.id;",
                new { tiendaId = actor.TiendaId })
        };

        return UserOpResult<IEnumerable<UserDto>>.Success(lista);
    }

    public async Task<UserOpResult<UserDto>> GetByIdAsync(Actor actor, long id)
    {
        if (!PuedeGestionarUsuarios(actor))
            return SinPermiso<UserDto>("No tiene permiso para ver usuarios.");

        using var conn = new MySqlConnection(_connectionString);
        var usuario = await ObtenerAsync(conn, id);

        return usuario is null || !PuedeVer(actor, usuario)
            ? NoEncontrado<UserDto>()
            : UserOpResult<UserDto>.Success(usuario);
    }

    public async Task<UserOpResult<UserDto>> CreateAsync(Actor actor, UserCreateDto dto)
    {
        if (!PuedeGestionarUsuarios(actor))
            return SinPermiso<UserDto>("No tiene permiso para crear usuarios.");

        bool esDemo = dto.EsDemo;
        var rol = esDemo ? "gerente" : dto.Role.Trim().ToLowerInvariant();

        if (!RolesValidos.Contains(rol))
            return UserOpResult<UserDto>.Fail(UserOpStatus.Invalid, "Rol no válido.");

        if (actor.Role != "superadmin" && rol == "superadmin")
            return SinPermiso<UserDto>("Solo el administrador universal puede crear otro superadmin.");

        if (actor.Role == "admin" && rol is not ("gerente" or "cliente"))
            return SinPermiso<UserDto>("Un administrador de tienda solo puede crear gerentes o cajeros de su tienda.");

        if (actor.Role == "gerente" && rol != "cliente")
            return SinPermiso<UserDto>("Un gerente solo puede crear cajeros (cliente) para su tienda.");

        long? managerId = actor.Role is "admin" or "gerente" ? actor.Id : null;
        string hash = BCrypt.Net.BCrypt.HashPassword(dto.Password, 11);
        string nombre = dto.Name.Trim();
        string username = dto.Username.Trim().ToLowerInvariant();
        string? correo = string.IsNullOrWhiteSpace(dto.Email) ? null : dto.Email.Trim();

        using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync();

        int? rolId = await conn.ExecuteScalarAsync<int?>(
            "SELECT id FROM roles WHERE name = @rol;", new { rol });

        if (rolId is null)
            return UserOpResult<UserDto>.Fail(
                UserOpStatus.Invalid, $"El rol '{rol}' no está configurado en la base de datos.");

        try
        {
            using var tx = await conn.BeginTransactionAsync();

            long? tiendaId = (actor.Role == "superadmin" || esDemo) ? null : actor.TiendaId;

            if (actor.Role == "superadmin" && !esDemo)
            {
                if (rol == "superadmin")
                {
                    tiendaId = null;
                }
                else if (rol == "admin" && (!dto.TiendaId.HasValue || dto.TiendaId.Value <= 0))
                {
                    string nombreTienda = string.IsNullOrWhiteSpace(dto.NombreTienda)
                        ? $"Tienda de {nombre}"
                        : dto.NombreTienda.Trim();

                    tiendaId = await conn.ExecuteScalarAsync<long>(
                        """
                        INSERT INTO tiendas (nombre, direccion, mensaje_pie, created_at, updated_at)
                        VALUES (@nombreTienda, 'Nicaragua', '¡Gracias por su preferencia!', NOW(), NOW());
                        SELECT LAST_INSERT_ID();
                        """,
                        new { nombreTienda }, tx);
                }
                else if (dto.TiendaId.HasValue && dto.TiendaId.Value > 0)
                {
                    tiendaId = dto.TiendaId.Value;
                }
                else
                {
                    return UserOpResult<UserDto>.Fail(UserOpStatus.Invalid, "Debe seleccionar una tienda para este usuario.");
                }
            }

            long id = await conn.ExecuteScalarAsync<long>(
                """
                INSERT INTO users
                  (name, username, email, password, role, role_id, tienda_id, must_change_password,
                   is_active, status, es_demo, expira_en, manager_id, created_at, updated_at)
                VALUES
                  (@nombre, @username, @correo, @hash, @rol, @rolId, @tiendaId, 0,
                   1, 'Activo', @esDemoInt, IF(@esDemoInt = 1, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 1 HOUR), NULL), @managerId, NOW(), NOW());
                SELECT LAST_INSERT_ID();
                """,
                new { nombre, username, correo, hash, rol, rolId, tiendaId, esDemoInt = esDemo ? 1 : 0, managerId }, tx);

            await AuditarAsync(conn, tx, id, actor.Id, "CREAR",
                $"Usuario: {username}; Rol: {rol}; Demo: {esDemo}; TiendaId: {tiendaId}");

            await tx.CommitAsync();

            var creado = await ObtenerAsync(conn, id);
            return UserOpResult<UserDto>.Success(creado!);
        }
        catch (MySqlException ex) when (ex.Number == 1062)
        {
            return UserOpResult<UserDto>.Fail(
                UserOpStatus.Conflict, "Ya existe un usuario registrado con ese username.");
        }
    }

    public async Task<UserOpResult<bool>> UpdateAsync(Actor actor, long id, UserUpdateDto dto)
    {
        if (!PuedeGestionarUsuarios(actor))
            return SinPermiso<bool>("No tiene permiso para editar usuarios.");

        using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync();

        var objetivo = await ObtenerAsync(conn, id);
        if (objetivo is null || !PuedeVer(actor, objetivo))
            return NoEncontrado<bool>();

        string nombre = dto.Name.Trim();
        string username = dto.Username.Trim().ToLowerInvariant();
        string? correo = string.IsNullOrWhiteSpace(dto.Email) ? null : dto.Email.Trim();
        string rol = dto.Role.Trim().ToLowerInvariant();

        if (!RolesValidos.Contains(rol))
            return UserOpResult<bool>.Fail(UserOpStatus.Invalid, "Rol no válido.");

        if (actor.Role != "superadmin" && rol == "superadmin")
            return SinPermiso<bool>("Solo un superadmin puede asignar el rol superadmin.");

        if (rol != objetivo.Role)
        {
            if (actor.Role is not ("superadmin" or "admin"))
                return SinPermiso<bool>("No tiene permiso para cambiar el rol.");

            if (actor.Id == id)
                return SinPermiso<bool>("No puede cambiar su propio rol.");
        }

        long? tiendaId = rol == "superadmin"
            ? null
            : (actor.Role == "superadmin" && dto.TiendaId.HasValue && dto.TiendaId.Value > 0)
                ? dto.TiendaId.Value
                : objetivo.TiendaId;

        int? rolId = await conn.ExecuteScalarAsync<int?>(
            "SELECT id FROM roles WHERE name = @rol;", new { rol });

        if (rolId is null)
            return UserOpResult<bool>.Fail(
                UserOpStatus.Invalid, "El rol no está configurado en la base de datos.");

        try
        {
            using var tx = await conn.BeginTransactionAsync();

            await conn.ExecuteAsync(
                """
                UPDATE users
                SET name = @nombre, username = @username, email = @correo,
                    role = @rol, role_id = @rolId, tienda_id = @tiendaId, updated_at = NOW()
                WHERE id = @id;
                """,
                new { nombre, username, correo, rol, rolId, tiendaId, id }, tx);

            await AuditarAsync(conn, tx, id, actor.Id, "EDITAR", $"Usuario: {username}");

            await tx.CommitAsync();
            return UserOpResult<bool>.Success(true);
        }
        catch (MySqlException ex) when (ex.Number == 1062)
        {
            return UserOpResult<bool>.Fail(
                UserOpStatus.Conflict, "Ya existe otro usuario con ese username.");
        }
    }

    public async Task<UserOpResult<bool>> SetEstadoAsync(Actor actor, long id, bool activo)
    {
        if (!PuedeGestionarUsuarios(actor))
            return SinPermiso<bool>("No tiene permiso para cambiar el estado de usuarios.");

        using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync();

        var objetivo = await ObtenerAsync(conn, id);
        if (objetivo is null || !PuedeVer(actor, objetivo))
            return NoEncontrado<bool>();

        if (!activo && actor.Id == id)
            return SinPermiso<bool>("No puede desactivar su propia cuenta.");

        using var tx = await conn.BeginTransactionAsync();

        await conn.ExecuteAsync(
            """
            UPDATE users
            SET is_active = @activoInt, status = @estado, updated_at = NOW()
            WHERE id = @id;
            """,
            new { activoInt = activo ? 1 : 0, estado = activo ? "Activo" : "Inactivo", id }, tx);

        await AuditarAsync(conn, tx, id, actor.Id,
            activo ? "ACTIVAR" : "DESACTIVAR", $"Usuario: {objetivo.Username}");

        await tx.CommitAsync();
        return UserOpResult<bool>.Success(true);
    }

    public async Task<bool> RegistrarSolicitudAsync(RegisterRequestDto dto)
    {
        string nombre = dto.Name.Trim();
        string username = dto.Username.Trim().ToLowerInvariant();
        string? correo = string.IsNullOrWhiteSpace(dto.Email) ? null : dto.Email.Trim();
        string hash = BCrypt.Net.BCrypt.HashPassword(dto.Password, 11);

        using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync();

        int? rolId = await conn.ExecuteScalarAsync<int?>(
            "SELECT id FROM roles WHERE name = 'cliente';");

        if (rolId is null) return false;

        try
        {
            using var tx = await conn.BeginTransactionAsync();

            long id = await conn.ExecuteScalarAsync<long>(
                """
                INSERT INTO users
                  (name, username, email, password, role, role_id, tienda_id, must_change_password,
                   is_active, status, manager_id, created_at, updated_at)
                VALUES
                  (@nombre, @username, @correo, @hash, 'cliente', @rolId, 1, 0,
                   0, 'Pendiente', NULL, NOW(), NOW());
                SELECT LAST_INSERT_ID();
                """,
                new { nombre, username, correo, hash, rolId }, tx);

            await AuditarAsync(conn, tx, id, id, "SOLICITUD", $"Usuario: {username}");

            await tx.CommitAsync();
            return true;
        }
        catch (MySqlException ex) when (ex.Number == 1062)
        {
            return false;
        }
    }

    public async Task<UserOpResult<bool>> ResolverSolicitudAsync(Actor actor, long id, bool aprobar)
    {
        if (actor.Role is not ("superadmin" or "admin"))
            return SinPermiso<bool>("Solo un administrador puede resolver solicitudes de cuenta.");

        using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync();

        var objetivo = await ObtenerAsync(conn, id);
        if (objetivo is null || !PuedeVer(actor, objetivo)) return NoEncontrado<bool>();

        if (!string.Equals(objetivo.Status, "Pendiente", StringComparison.OrdinalIgnoreCase))
            return UserOpResult<bool>.Fail(UserOpStatus.Conflict, "La solicitud ya fue resuelta.");

        using var tx = await conn.BeginTransactionAsync();

        await conn.ExecuteAsync(
            """
            UPDATE users
            SET is_active = @activo, status = @estado, updated_at = NOW()
            WHERE id = @id;
            """,
            new { activo = aprobar ? 1 : 0, estado = aprobar ? "Activo" : "Rechazado", id }, tx);

        await AuditarAsync(conn, tx, id, actor.Id,
            aprobar ? "APROBAR" : "RECHAZAR", $"Usuario: {objetivo.Username}");

        await tx.CommitAsync();
        return UserOpResult<bool>.Success(true);
    }

    public async Task<UserOpResult<bool>> ResetPasswordAsync(Actor actor, long id, string password)
    {
        if (!PuedeGestionarUsuarios(actor))
            return SinPermiso<bool>("No tiene permiso para restablecer contraseñas.");

        using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync();

        var objetivo = await ObtenerAsync(conn, id);
        if (objetivo is null || !PuedeVer(actor, objetivo))
            return NoEncontrado<bool>();

        string hash = BCrypt.Net.BCrypt.HashPassword(password, 11);

        using var tx = await conn.BeginTransactionAsync();

        await conn.ExecuteAsync(
            """
            UPDATE users
            SET password = @hash, must_change_password = 1, updated_at = NOW()
            WHERE id = @id;
            """,
            new { hash, id }, tx);

        await AuditarAsync(conn, tx, id, actor.Id, "RESET_PASSWORD",
            $"Usuario: {objetivo.Username}");

        await tx.CommitAsync();
        return UserOpResult<bool>.Success(true);
    }
}
