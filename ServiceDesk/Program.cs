using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Mvc;
using ServiceDesk.Infrastructure;

var builder = WebApplication.CreateBuilder(args);
// DB 연결 문자열 등 PC/서버별 민감 설정 (git 제외 파일). 예시는 appsettings.Local.example.json
builder.Configuration.AddJsonFile("appsettings.Local.json", optional: true, reloadOnChange: true);

builder.Services.AddControllersWithViews(o =>
{
    o.Filters.Add<BizExceptionFilter>();
    o.Filters.Add(new AutoValidateAntiforgeryTokenAttribute());   // 모든 POST CSRF 검증
});
builder.Services.AddAntiforgery(o => o.HeaderName = "X-CSRF-TOKEN");
// 한글을 &#x..; 엔티티로 바꾸지 않고 그대로 출력 (XSS 인코딩은 그대로 유지)
builder.Services.Configure<Microsoft.Extensions.WebEncoders.WebEncoderOptions>(o =>
    o.TextEncoderSettings = new System.Text.Encodings.Web.TextEncoderSettings(System.Text.Unicode.UnicodeRanges.All));

builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(o =>
    {
        o.LoginPath = "/Account/Login";
        o.LogoutPath = "/Account/Logout";
        o.AccessDeniedPath = "/Account/Denied";
        o.Cookie.Name = "ServiceDesk.Auth";
        o.Cookie.HttpOnly = true;
        o.Cookie.SameSite = SameSiteMode.Lax;
        o.Cookie.SecurePolicy = CookieSecurePolicy.SameAsRequest;
        o.ExpireTimeSpan = TimeSpan.FromHours(8);
        o.SlidingExpiration = true;
        // AJAX 요청은 로그인 페이지로 리다이렉트하지 않고 401 반환
        o.Events.OnRedirectToLogin = ctx =>
        {
            if (ctx.Request.Headers.XRequestedWith == "fetch") ctx.Response.StatusCode = 401;
            else ctx.Response.Redirect(ctx.RedirectUri);
            return Task.CompletedTask;
        };
        // 권한 없는 AJAX 요청은 권한 없음 페이지(200)로 보내지 않고 403 반환 → 화면에서 오류로 처리
        o.Events.OnRedirectToAccessDenied = ctx =>
        {
            if (ctx.Request.Headers.XRequestedWith == "fetch") ctx.Response.StatusCode = 403;
            else ctx.Response.Redirect(ctx.RedirectUri);
            return Task.CompletedTask;
        };
    });

builder.Services.AddAuthorizationBuilder()
    .AddPolicy("Admin", p => p.RequireClaim(AppClaims.CompanyType, "M").RequireClaim(AppClaims.Role, "A"))
    .AddPolicy("UserAdmin", p => p.RequireClaim(AppClaims.Role, "A"))   // 사용자관리 : 관리사·고객사 관리자
    .SetFallbackPolicy(new Microsoft.AspNetCore.Authorization.AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build());

builder.Services.AddSingleton<Db>();
builder.Services.AddSingleton<ContentSanitizer>();

var app = builder.Build();

if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/Home/Error");
    app.UseHsts();
    app.UseHttpsRedirection();
}

app.UseStaticFiles();
app.UseRouting();
app.UseAuthentication();
app.UseAuthorization();

app.MapControllerRoute("default", "{controller=Request}/{action=Index}/{id?}");

await BootstrapAdminAsync(app);
app.Run();

/// 최초 실행 시 사용자가 한 명도 없으면 기본 관리사/관리자 계정 생성
static async Task BootstrapAdminAsync(WebApplication app)
{
    var db = app.Services.GetRequiredService<Db>();
    var cfg = app.Configuration.GetSection("Bootstrap");
    try
    {
        var cnt = await db.GetAsync<int>("usp_Auth_UserCount");
        if (cnt > 0) return;
        var password = cfg["AdminPassword"];
        if (string.IsNullOrWhiteSpace(password))
        {
            app.Logger.LogWarning("등록된 사용자가 없습니다. appsettings.Local.json 의 Bootstrap:AdminPassword 를 설정하면 최초 관리자 계정이 생성됩니다.");
            return;
        }
        await db.ExecAsync("usp_Auth_Bootstrap", new
        {
            COMPANY_NM = cfg["CompanyName"] ?? "관리사",
            USER_ID = cfg["AdminId"] ?? "admin",
            USER_NM = cfg["AdminName"] ?? "관리자",
            PASSWORD_HASH = PasswordHasher.Hash(password)
        });
        app.Logger.LogWarning("기본 관리자 계정({Id})이 생성되었습니다. 로그인 후 비밀번호를 변경하세요.", cfg["AdminId"]);
    }
    catch (Exception ex)
    {
        app.Logger.LogError(ex, "기본 관리자 생성 실패 - DB 연결 및 DB 스크립트 설치 여부를 확인하세요.");
    }
}
