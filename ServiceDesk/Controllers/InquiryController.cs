using Microsoft.AspNetCore.Mvc;
using ServiceDesk.Infrastructure;
using ServiceDesk.Models;

namespace ServiceDesk.Controllers;

/// <summary>일반문의 (문의목록 / 상세 탭)</summary>
public sealed class InquiryController(Db db, ContentSanitizer sanitizer) : Controller
{
    private const int PageSize = 15;

    public async Task<IActionResult> Index(string? keyword, int page = 1, int? no = null)
    {
        ViewData["OpenNo"] = no;
        return View(await LoadList(keyword, page));
    }

    [HttpGet]
    public async Task<IActionResult> List(string? keyword, int page = 1)
        => PartialView("_List", await LoadList(keyword, page));

    [HttpGet]
    public async Task<IActionResult> Detail(int id = 0)
    {
        InquiryDetail item;
        if (id == 0)
        {
            item = new InquiryDetail
            {
                InquiryDt = DateTime.Today,
                CompanyId = User.CompanyId(), CompanyNm = User.CompanyName(),
                UserId = User.UserId(), UserNm = User.UserName()
            };
        }
        else
        {
            try
            {
                item = await db.GetAsync<InquiryDetail>("usp_Inquiry_Get", new
                {
                    INQUIRY_NO = id, LOGIN_COMPANY_ID = User.CompanyId(),
                    LOGIN_USER_ID = User.UserId(), LOGIN_COMPANY_TYPE = User.CompanyType()
                }) ?? throw new BizException("문의 내용을 찾을 수 없습니다.");
            }
            catch (BizException ex)
            {
                return PartialView("_NotFound", ex.Message);
            }
        }

        var isOwner = item.CompanyId == User.CompanyId() && item.UserId == User.UserId();
        var vm = new InquiryDetailVm
        {
            Item = item,
            CanEdit = id == 0 || isOwner,
            CanDelete = id != 0 && (isOwner || User.IsManager()),
            Comments = id == 0 ? new CommentsVm() : await CommentController.LoadAsync(db, "I", id, true, User)
        };
        return PartialView("_Detail", vm);
    }

    [HttpPost]
    public async Task<IActionResult> Save([FromBody] InquirySaveInput input)
    {
        var no = await db.GetAsync<int>("usp_Inquiry_Save", new
        {
            INQUIRY_NO = input.InquiryNo,
            TITLE = input.Title,
            CONTENT = sanitizer.Sanitize(input.Content),
            SECRET_YN = input.Secret ? "Y" : "N",
            LOGIN_COMPANY_ID = User.CompanyId(),
            LOGIN_USER_ID = User.UserId(),
            LOGIN_USER_NM = User.UserName()
        });
        return Json(new { ok = true, inquiryNo = no });
    }

    [HttpPost]
    public async Task<IActionResult> Delete(int inquiryNo)
    {
        await db.ExecAsync("usp_Inquiry_Delete", new
        {
            INQUIRY_NO = inquiryNo, LOGIN_COMPANY_ID = User.CompanyId(),
            LOGIN_USER_ID = User.UserId(), LOGIN_COMPANY_TYPE = User.CompanyType()
        });
        return Json(new { ok = true });
    }

    private async Task<(string? Keyword, PagedList<InquiryListRow> Rows)> LoadList(string? keyword, int page)
    {
        if (page < 1) page = 1;
        var rows = (await db.ListAsync<InquiryListRow>("usp_Inquiry_List", new
        {
            LOGIN_COMPANY_ID = User.CompanyId(), LOGIN_USER_ID = User.UserId(), LOGIN_COMPANY_TYPE = User.CompanyType(),
            KEYWORD = keyword, PAGE = page, PAGE_SIZE = PageSize
        })).ToList();
        return (keyword, new PagedList<InquiryListRow>
        {
            Items = rows, Total = rows.FirstOrDefault()?.TotalCnt ?? 0, Page = page, PageSize = PageSize
        });
    }
}
