using System.Security.Cryptography;

namespace ServiceDesk.Infrastructure;

/// <summary>
/// 비밀번호 단방향 암호화 (PBKDF2-HMAC-SHA256, 사용자별 랜덤 Salt).
/// 저장 형식 : PBKDF2$반복횟수$Salt(Base64)$Hash(Base64)
/// 로그인 시 입력값을 동일 Salt 로 해시하여 고정 시간 비교합니다. (평문은 저장/전송/로그되지 않음)
/// </summary>
public static class PasswordHasher
{
    private const int Iterations = 210_000;
    private const int SaltSize = 16;
    private const int HashSize = 32;

    public static string Hash(string password)
    {
        var salt = RandomNumberGenerator.GetBytes(SaltSize);
        var hash = Rfc2898DeriveBytes.Pbkdf2(password, salt, Iterations, HashAlgorithmName.SHA256, HashSize);
        return $"PBKDF2${Iterations}${Convert.ToBase64String(salt)}${Convert.ToBase64String(hash)}";
    }

    /// <param name="needsRehash">반복 횟수 정책이 바뀐 경우 true → 로그인 시 재암호화하여 저장</param>
    public static bool Verify(string password, string stored, out bool needsRehash)
    {
        needsRehash = false;
        var parts = stored.Split('$');
        if (parts.Length != 4 || parts[0] != "PBKDF2" || !int.TryParse(parts[1], out var iter))
            return false;

        try
        {
            var salt = Convert.FromBase64String(parts[2]);
            var expected = Convert.FromBase64String(parts[3]);
            var actual = Rfc2898DeriveBytes.Pbkdf2(password, salt, iter, HashAlgorithmName.SHA256, expected.Length);
            var ok = CryptographicOperations.FixedTimeEquals(actual, expected);
            needsRehash = ok && iter != Iterations;
            return ok;
        }
        catch (FormatException)
        {
            return false;
        }
    }
}
