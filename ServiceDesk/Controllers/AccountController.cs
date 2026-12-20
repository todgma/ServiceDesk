using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using ServiceDesk.Infrastructure;
using ServiceDesk.Models;

namespace ServiceDesk.Controllers;

public sealed class AccountController(Db db) : Controller
{
    [AllowAnonymous, HttpGet]
    public IActionResult Login(string? returnUrl)
    {
        if (User.Identity?.IsAuthenticated == true) return LocalRedirect(SafeReturn(returnUrl));
        ViewData["ReturnUrl"] = returnUrl;
        return View();
    }

    [AllowAnonymous, HttpPost]
    public async Task<IActionResult> Login(string userId, string password, bool remember, string? returnUrl)
    {
        ViewData["ReturnUrl"] = returnUrl;
        ViewData["UserId"] = userId;

        if (string.IsNullOrWhiteSpace(userId) || string.IsNullOrEmpty(password))
        {
            ViewData["Error"] = "아이디와 비밀번호를 입력하세요.";
            return View();
        }

        var user = await db.GetAsync<LoginUser>("usp_Auth_GetUser", new { USER_ID = userId.Trim() });
        if (user == null || !PasswordHasher.Verify(password, user.PasswordHash, out var rehash))
        {
            ViewData["Error"] = "아이디 또는 비밀번호가 올바르지 않습니다.";
            return View();
        }

        await db.ExecAsync("usp_Auth_LoginSuccess", new
        {
            COMPANY_ID = user.CompanyId,
            USER_ID = user.UserId,
            PASSWORD_HASH = rehash ? PasswordHasher.Hash(password) : null
        });

        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, user.UserId),
            new(ClaimTypes.Name, user.UserNm),
            new(AppClaims.CompanyId, user.CompanyId.ToString()),
            new(AppClaims.CompanyName, user.CompanyNm),
            new(AppClaims.CompanyType, user.CompanyType),
            new(AppClaims.Role, user.UserRole)
        };
        var principal = new ClaimsPrincipal(new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme));
        await HttpContext.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, principal,
            new AuthenticationProperties { IsPersistent = remember });

        return LocalRedirect(SafeReturn(returnUrl));
    }

    [HttpPost]
    public async Task<IActionResult> Logout()
    {
        await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        return RedirectToAction(nameof(Login));
    }

    /// <summary>본인 비밀번호 변경</summary>
    [HttpPost]
    public async Task<IActionResult> ChangePassword(string current, string next)
    {
        if (string.IsNullOrEmpty(next) || next.Length < 8)
            throw new BizException("새 비밀번호는 8자 이상 입력하세요.");

        var user = await db.GetAsync<LoginUser>("usp_Auth_GetUser", new { USER_ID = User.UserId() });
        if (user == null || !PasswordHasher.Verify(current ?? "", user.PasswordHash, out _))
            throw new BizException("현재 비밀번호가 올바르지 않습니다.");

        await db.ExecAsync("usp_Auth_ChangePassword", new
        {
            COMPANY_ID = User.CompanyId(),
            USER_ID = User.UserId(),
            PASSWORD_HASH = PasswordHasher.Hash(next)
        });
        return Json(new { ok = true });
    }

    [AllowAnonymous]
    public IActionResult Denied() => View();

    private string SafeReturn(string? url) => !string.IsNullOrEmpty(url) && Url.IsLocalUrl(url) ? url : "/";
}
