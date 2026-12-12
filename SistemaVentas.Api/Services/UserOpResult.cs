namespace SistemaVentas.Api.Services;

public enum UserOpStatus { Ok, NotFound, Forbidden, Conflict, Invalid }

public record Actor(long Id, string Role, long TiendaId);

public record UserOpResult<T>(UserOpStatus Status, T? Value = default, string? Message = null)
{
    public static UserOpResult<T> Success(T value) => new(UserOpStatus.Ok, value);

    public static UserOpResult<T> Fail(UserOpStatus status, string message) =>
        new(status, default, message);
}
