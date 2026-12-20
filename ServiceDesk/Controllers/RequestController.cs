using Microsoft.AspNetCore.Mvc;
using ServiceDesk.Infrastructure;
using ServiceDesk.Models;

namespace ServiceDesk.Controllers;

/// <summary>확인요청 (요청목록 / 요청내용 탭)</summary>
public sealed class RequestController(Db db, ContentSanitizer sanitizer) : Controller
{
    private const int PageSize = 15;

    public async Task<IActionResult> Index(RequestSearch s, int? no)
    {
        Normalize(s);
        ViewData["OpenNo"] = no;
        return View(await LoadList(s));
    }

    [HttpGet]
    public async Task<IActionResult> List(RequestSearch s)
    {
        Normalize(s);
        return PartialView("_List", await LoadList(s));
    }

    [HttpGet]
    public async Task<IActionResult> Detail(int id = 0)
    {
        var isManager = User.IsManager();
        var login = User.Login();

        RequestDetail item;
        if (id == 0)
        {
            item = new RequestDetail
            {
                RequestDt = DateTime.Today,
                CompanyId = User.CompanyId(),
                CompanyNm = User.CompanyName(),
                UserId = User.UserId(),
                UserNm = User.UserName(),
                StatusNm = RequestStatus.Name(RequestStatus.Received)
            };
        }
        else
        {
            var found = await db.GetAsync<RequestDetail>("usp_Request_Get", new
            {
                REQUEST_NO = id, LOGIN_COMPANY_ID = User.CompanyId(), LOGIN_COMPANY_TYPE = User.CompanyType()
            });
            if (found == null) return PartialView("_NotFound", "요청 내용을 찾을 수 없거나 조회 권한이 없습니다.");
            item = found;
            await db.ExecAsync("usp_Request_View", new { REQUEST_NO = id, LOGIN_COMPANY_ID = User.CompanyId(),
                LOGIN_USER_ID = User.UserId(), LOGIN_USER_NM = User.UserName(), LOGIN_COMPANY_TYPE = User.CompanyType() });
        }

        var isNew = id == 0;
        var isOwner = item.CompanyId == User.CompanyId() && item.UserId == User.UserId();
        var sameCompany = item.CompanyId == User.CompanyId();

        var vm = new RequestDetailVm
        {
            Item = item,
            CanEdit = isNew || (isOwner && item.StatusCd == RequestStatus.Received),
            CanDelete = !isNew && isManager,
            CanManageStatus = !isNew && isManager && item.StatusCd != RequestStatus.Completed,
            CanInspect = !isNew && !isManager && sameCompany && item.StatusCd == RequestStatus.InspectReq,
            Confirms = isNew ? [] : (await db.ListAsync<ConfirmRow>("usp_Request_ConfirmList", new { REQUEST_NO = id })).ToList(),
            Histories = isNew ? [] : (await db.ListAsync<HistRow>("usp_Request_HistList", new { REQUEST_NO = id })).ToList(),
            RecentDocs = (await db.ListAsync<RecentDoc>("usp_RecentDoc_List", new
            {
                LOGIN_COMPANY_ID = User.CompanyId(), LOGIN_USER_ID = User.UserId(), LOGIN_COMPANY_TYPE = User.CompanyType()
            })).ToList(),
            Managers = isManager ? (await db.ListAsync<ManagerUser>("usp_User_ManagerList")).ToList() : [],
            Comments = isNew ? new CommentsVm() : await CommentController.LoadAsync(db, "R", id, isManager || sameCompany, User)
        };
        return PartialView("_Detail", vm);
    }

    [HttpPost]
    public async Task<IActionResult> Save([FromBody] RequestSaveInput input)
    {
        var no = await db.GetAsync<int>("usp_Request_Save", new
        {
            REQUEST_NO = input.RequestNo,
            REQUEST_DT = (input.RequestDt ?? DateTime.Today).Date,
            TITLE = input.Title,
            CONTENT = sanitizer.Sanitize(input.Content),
            LOGIN_COMPANY_ID = User.CompanyId(),
            LOGIN_USER_ID = User.UserId(),
            LOGIN_USER_NM = User.UserName()
        });
        return Json(new { ok = true, requestNo = no });
    }

    [HttpPost]
    public async Task<IActionResult> ChangeStatus([FromBody] StatusInput input)
    {
        await db.ExecAsync("usp_Request_ChangeStatus", new
        {
            REQUEST_NO = input.RequestNo,
            STATUS_CD = input.StatusCd,
            LOGIN_COMPANY_ID = User.CompanyId(),
            LOGIN_USER_ID = User.UserId(),
            LOGIN_USER_NM = User.UserName(),
            LOGIN_COMPANY_TYPE = User.CompanyType()
        });
        return Json(new { ok = true, statusNm = RequestStatus.Name(input.StatusCd) });
    }

    [HttpPost]
    public async Task<IActionResult> SetAssignee([FromBody] AssigneeInput input)
    {
        int? coId = null; string? uid = null;
        if (!string.IsNullOrEmpty(input.Assignee))
        {
            var p = input.Assignee.Split('|', 2);
            if (p.Length == 2 && int.TryParse(p[0], out var c)) { coId = c; uid = p[1]; }
        }
        await db.ExecAsync("usp_Request_SetAssignee", new
        {
            REQUEST_NO = input.RequestNo,
            ASSIGNEE_COMPANY_ID = coId,
            ASSIGNEE_USER_ID = uid,
            LOGIN_USER_ID = User.UserId(),
            LOGIN_COMPANY_TYPE = User.CompanyType()
        });
        return Json(new { ok = true });
    }

    [HttpPost]
    public async Task<IActionResult> Delete(int requestNo)
    {
        await db.ExecAsync("usp_Request_Delete", new
        {
            REQUEST_NO = requestNo, LOGIN_USER_ID = User.UserId(), LOGIN_COMPANY_TYPE = User.CompanyType()
        });
        return Json(new { ok = true });
    }

    private static void Normalize(RequestSearch s)
    {
        s.ToDt ??= DateTime.Today;
        s.FromDt ??= s.ToDt.Value.AddMonths(-3);
        if (s.Page < 1) s.Page = 1;
    }

    private async Task<(RequestSearch Search, PagedList<RequestListRow> Rows)> LoadList(RequestSearch s)
    {
        var rows = (await db.ListAsync<RequestListRow>("usp_Request_List", new
        {
            LOGIN_COMPANY_ID = User.CompanyId(),
            LOGIN_COMPANY_TYPE = User.CompanyType(),
            FROM_DT = s.FromDt, TO_DT = s.ToDt,
            STATUS_CD = s.StatusCd, KEYWORD = s.Keyword,
            PAGE = s.Page, PAGE_SIZE = PageSize
        })).ToList();
        return (s, new PagedList<RequestListRow>
        {
            Items = rows, Total = rows.FirstOrDefault()?.TotalCnt ?? 0, Page = s.Page, PageSize = PageSize
        });
    }
}
