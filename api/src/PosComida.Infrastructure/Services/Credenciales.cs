using System.Text.RegularExpressions;
using PosComida.Application;

namespace PosComida.Infrastructure.Services;

/// <summary>Reglas del usuario y la contraseña, en un solo lugar para que valgan igual al crear una persona, un negocio o cambiar la clave.</summary>
public static partial class Credenciales
{
    public const int MinClave = 8;
    [GeneratedRegex("^[a-z0-9][a-z0-9._-]{2,39}$")] private static partial Regex FormaUsuario();

    public static string ValidarUsuario(string? usuario)
    {
        var u = (usuario ?? "").Trim().ToLowerInvariant();
        if (!FormaUsuario().IsMatch(u))
            throw new DominioException("El usuario debe tener de 3 a 40 caracteres: letras minúsculas, números, punto, guion o guion bajo (ej. maria.perez).");
        return u;
    }

    public static string ValidarClave(string? clave)
    {
        if (clave is null || clave.Length < MinClave) throw new DominioException($"La contraseña debe tener al menos {MinClave} caracteres.");
        if (clave.Length > 72) throw new DominioException("La contraseña puede tener hasta 72 caracteres.");
        if (clave.All(char.IsDigit) && clave.Distinct().Count() < 3) throw new DominioException("Esa contraseña es demasiado fácil de adivinar.");
        return clave;
    }
}
