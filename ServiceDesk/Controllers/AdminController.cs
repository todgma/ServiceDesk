using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using ServiceDesk.Infrastructure;
using ServiceDesk.Models;

namespace ServiceDesk.Controllers;

/// <summary>
/// 관리자 메뉴
/// - 사용자관리 : 관리자 권한(관리사·고객사 공통). 고객사 관리자는 본인 회사 사용자만 (SP 에서 범위 검증)
/// - 회사 등록/삭제, 일정관리, 통계 : 관리사 관리자 전용
/// </summary>
[Authorize(Policy = "UserAdmin")]
public sealed class AdminController(Db db) : Controller
{
    // ================================================================ 사용자관리
    public IActionResult Users() => View();

    [HttpGet]
    public async Task<IActionResult> CompanyList()
        => Json(await db.ListAsync<CompanyRow>("usp_Company_List", new { LOGIN_COMPANY_ID = User.CompanyId(), LOGIN_USER_ID = User.UserId() }));

    [HttpPost, Authorize(Policy = "Admin")]
    public async Task<IActionResult> CompanySave([FromBody] CompanySaveInput input)
    {
        var saved = await db.GetAsync<int>("usp_Company_Save", new
        {
            COMPANY_ID = input.CompanyId,
            COMPANY_NM = input.CompanyNm,
            COMPANY_TYPE = input.CompanyType,
            LOGIN_USER_ID = User.UserId()
        });
        return Json(new { ok = true, companyId = saved });
    }

    [HttpPost, Authorize(Policy = "Admin")]
    public async Task<IActionResult> CompanyDelete(int companyId)
    {
        await db.ExecAsync("usp_Company_Delete", new { COMPANY_ID = companyId, LOGIN_COMPANY_ID = User.CompanyId() });
        return Json(new { ok = true });
    }

    [HttpGet]
    public async Task<IActionResult> UserList(int companyId)
        => Json(await db.ListAsync<UserRow>("usp_User_List", new { COMPANY_ID = companyId, LOGIN_COMPANY_ID = User.CompanyId(), LOGIN_USER_ID = User.UserId() }));

    [HttpPost]
    public async Task<IActionResult> UserSave([FromBody] UserSaveInput input)
    {
        if (input.IsNew && string.IsNullOrEmpty(input.Password))
            throw new BizException("비밀번호를 입력하세요.");
        if (!string.IsNullOrEmpty(input.Password) && input.Password.Length < 8)
            throw new BizException("비밀번호는 8자 이상 입력하세요.");
        if (!System.Text.RegularExpressions.Regex.IsMatch(input.UserId ?? "", "^[A-Za-z0-9._@-]{3,50}$"))
            throw new BizException("ID는 영문, 숫자, . _ @ - 조합 3~50자로 입력하세요.");

        await db.ExecAsync("usp_User_Save", new
        {
            MODE = input.IsNew ? "I" : "U",
            COMPANY_ID = input.CompanyId,
            USER_ID = input.UserId,
            USER_NM = input.UserNm,
            PASSWORD_HASH = string.IsNullOrEmpty(input.Password) ? null : PasswordHasher.Hash(input.Password),
            USER_ROLE = input.UserRole,
            LOGIN_COMPANY_ID = User.CompanyId(),
            LOGIN_USER_ID = User.UserId()
        });
        return Json(new { ok = true });
    }

    [HttpPost]
    public async Task<IActionResult> UserDelete(int companyId, string userId)
    {
        await db.ExecAsync("usp_User_Delete", new
        {
            COMPANY_ID = companyId,
            USER_ID = userId,
            LOGIN_COMPANY_ID = User.CompanyId(),
            LOGIN_USER_ID = User.UserId()
        });
        return Json(new { ok = true });
    }

    // ================================================================ 일정관리
    [Authorize(Policy = "Admin")]
    public IActionResult Schedule() => View();

    // ================================================================ 통계
    [Authorize(Policy = "Admin")]
    public IActionResult Stats() => View();

    [HttpGet, Authorize(Policy = "Admin")]
    public async Task<IActionResult> StatsData(DateTime? from, DateTime? to)
    {
        var toDt = (to ?? DateTime.Today).Date;
        var fromDt = (from ?? toDt.AddMonths(-3)).Date;
        if (fromDt > toDt) (fromDt, toDt) = (toDt, fromDt);

        var p = new { FROM_DT = fromDt, TO_DT = toDt };
        var byStatus = await db.ListAsync<StatusStat>("usp_Stats_RequestByStatus", p);
        var byCompany = await db.ListAsync<CompanyStat>("usp_Stats_RequestByCompany", p);
        return Json(new { from = fromDt.ToString("yyyy-MM-dd"), to = toDt.ToString("yyyy-MM-dd"), byStatus, byCompany });
    }
}
