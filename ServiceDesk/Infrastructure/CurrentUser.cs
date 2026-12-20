using System.Security.Claims;

namespace ServiceDesk.Infrastructure;

public static class AppClaims
{
    public const string CompanyId = "sd:company_id";
    public const string CompanyName = "sd:company_nm";
    public const string CompanyType = "sd:company_type";   // M: 관리사, C: 고객사
    public const string Role = "sd:role";                  // A: 관리자, U: 사용자
}

/// <summary>로그인 사용자 정보 확장 메서드</summary>
public static class CurrentUser
{
    public static int CompanyId(this ClaimsPrincipal u) => int.Parse(u.FindFirstValue(AppClaims.CompanyId) ?? "0");
    public static string UserId(this ClaimsPrincipal u) => u.FindFirstValue(ClaimTypes.NameIdentifier) ?? "";
    public static string UserName(this ClaimsPrincipal u) => u.FindFirstValue(ClaimTypes.Name) ?? "";
    public static string CompanyName(this ClaimsPrincipal u) => u.FindFirstValue(AppClaims.CompanyName) ?? "";
    public static string CompanyType(this ClaimsPrincipal u) => u.FindFirstValue(AppClaims.CompanyType) ?? "C";
    public static string Role(this ClaimsPrincipal u) => u.FindFirstValue(AppClaims.Role) ?? "U";

    /// <summary>관리사 소속 사용자</summary>
    public static bool IsManager(this ClaimsPrincipal u) => u.CompanyType() == "M";

    /// <summary>관리자 메뉴 사용 가능 (관리사 + 관리자)</summary>
    public static bool IsAdmin(this ClaimsPrincipal u) => u.IsManager() && u.Role() == "A";

    /// <summary>사용자관리 가능 (관리사·고객사 관리자). 고객사는 본인 회사 한정</summary>
    public static bool IsUserAdmin(this ClaimsPrincipal u) => u.Role() == "A";

    /// <summary>SP 공통 로그인 파라미터</summary>
    public static object Login(this ClaimsPrincipal u) => new
    {
        LOGIN_COMPANY_ID = u.CompanyId(),
        LOGIN_USER_ID = u.UserId(),
        LOGIN_USER_NM = u.UserName(),
        LOGIN_COMPANY_TYPE = u.CompanyType()
    };
}
