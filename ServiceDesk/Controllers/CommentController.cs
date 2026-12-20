using System.Security.Claims;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Mvc;
using ServiceDesk.Infrastructure;
using ServiceDesk.Models;

namespace ServiceDesk.Controllers;

/// <summary>댓글 (확인요청 / 일반문의 공통). 등록 권한은 SP 에서 최종 검증합니다.</summary>
public sealed partial class CommentController(Db db, IWebHostEnvironment env) : Controller
{
    private const int MaxImages = 10;

    /// <summary>업로드 API 가 만든 경로만 허용 (/uploads/yyyyMM/32자리GUID.확장자)</summary>
    [GeneratedRegex(@"^/uploads/\d{6}/[0-9a-f]{32}\.(png|jpg|jpeg|gif|webp|bmp)$")]
    private static partial Regex UploadPath();

    public static async Task<CommentsVm> LoadAsync(Db db, string boardType, int refNo, bool canWrite, ClaimsPrincipal user)
        => new()
        {
            BoardType = boardType,
            RefNo = refNo,
            CanWrite = canWrite,
            Items = (await db.ListAsync<CommentRow>("usp_Comment_List", new { BOARD_TYPE = boardType, REF_NO = refNo })).ToList()
        };

    [HttpGet]
    public async Task<IActionResult> List(string boardType, int refNo, bool canWrite)
        => PartialView("_Comments", await LoadAsync(db, boardType, refNo, canWrite, User));

    [HttpPost]
    public async Task<IActionResult> Save([FromBody] CommentInput input)
    {
        if ((input.Content ?? "").Length > 2000) throw new BizException("댓글은 2,000자 이내로 입력하세요.");
        var images = (input.Images ?? []).Distinct().ToList();
        if (images.Count > MaxImages) throw new BizException($"이미지는 댓글당 {MaxImages}개까지 첨부할 수 있습니다.");
        foreach (var url in images)
        {
            // 외부 URL·임의 경로 차단 + 실제 업로드된 파일인지 확인
            if (!UploadPath().IsMatch(url) || !System.IO.File.Exists(Path.Combine(env.WebRootPath, url.TrimStart('/'))))
                throw new BizException("첨부 이미지가 올바르지 않습니다. 다시 붙여넣어 주세요.");
        }

        await db.ExecAsync("usp_Comment_Save", new
        {
            BOARD_TYPE = input.BoardType,
            REF_NO = input.RefNo,
            CONTENT = input.Content ?? "",
            IMAGES = images.Count == 0 ? null : string.Join('|', images),
            LOGIN_COMPANY_ID = User.CompanyId(),
            LOGIN_USER_ID = User.UserId(),
            LOGIN_USER_NM = User.UserName(),
            LOGIN_COMPANY_TYPE = User.CompanyType()
        });
        return Json(new { ok = true });
    }

    [HttpPost]
    public async Task<IActionResult> Delete(int commentNo)
    {
        await db.ExecAsync("usp_Comment_Delete", new
        {
            COMMENT_NO = commentNo,
            LOGIN_COMPANY_ID = User.CompanyId(),
            LOGIN_USER_ID = User.UserId(),
            LOGIN_COMPANY_TYPE = User.CompanyType()
        });
        return Json(new { ok = true });
    }
}
