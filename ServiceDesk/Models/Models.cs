namespace ServiceDesk.Models;

// ---------------------------------------------------------------- 공통
public sealed class CodeItem
{
    public string Cd { get; set; } = "";
    public string CdNm { get; set; } = "";
}

public sealed class LoginUser
{
    public int CompanyId { get; set; }
    public string UserId { get; set; } = "";
    public string UserNm { get; set; } = "";
    public string PasswordHash { get; set; } = "";
    public string UserRole { get; set; } = "U";
    public string CompanyNm { get; set; } = "";
    public string CompanyType { get; set; } = "C";
}

public sealed class PagedList<T>
{
    public IReadOnlyList<T> Items { get; init; } = [];
    public int Total { get; init; }
    public int Page { get; init; } = 1;
    public int PageSize { get; init; } = 20;
    public int PageCount => Math.Max(1, (int)Math.Ceiling(Total / (double)PageSize));
}

/// <summary>진행상태 코드 / 표시 정보</summary>
public static class RequestStatus
{
    public const string Received = "10";      // 접수
    public const string Reviewing = "20";     // 검토중
    public const string ConfirmReq = "30";    // 확인요청
    public const string InspectReq = "40";    // 검수요청
    public const string Recheck = "50";       // 재확인요청
    public const string Completed = "60";     // 검수완료

    public static readonly IReadOnlyDictionary<string, string> Names = new Dictionary<string, string>
    {
        [Received] = "접수", [Reviewing] = "검토중", [ConfirmReq] = "확인요청",
        [InspectReq] = "검수요청", [Recheck] = "재확인요청", [Completed] = "검수완료"
    };

    public static string Name(string? cd) => cd != null && Names.TryGetValue(cd, out var n) ? n : cd ?? "";
}

// ---------------------------------------------------------------- 관리자
public sealed class CompanyRow
{
    public int CompanyId { get; set; }
    public string CompanyNm { get; set; } = "";
    public string CompanyType { get; set; } = "C";
    public int UserCnt { get; set; }
}

public sealed class UserRow
{
    public int CompanyId { get; set; }
    public string UserId { get; set; } = "";
    public string UserNm { get; set; } = "";
    public string UserRole { get; set; } = "U";
    public DateTime? LastLoginAt { get; set; }
}

public sealed class ManagerUser
{
    public int CompanyId { get; set; }
    public string UserId { get; set; } = "";
    public string UserNm { get; set; } = "";
    public string CompanyNm { get; set; } = "";
}

public sealed class CompanySaveInput
{
    public int CompanyId { get; set; }
    public string CompanyNm { get; set; } = "";
    public string CompanyType { get; set; } = "C";
}

public sealed class UserSaveInput
{
    public bool IsNew { get; set; }
    public int CompanyId { get; set; }
    public string UserId { get; set; } = "";
    public string UserNm { get; set; } = "";
    public string? Password { get; set; }
    public string UserRole { get; set; } = "U";
}

public sealed class StatusStat
{
    public string StatusCd { get; set; } = "";
    public string StatusNm { get; set; } = "";
    public int Cnt { get; set; }
}

public sealed class CompanyStat
{
    public int CompanyId { get; set; }
    public string CompanyNm { get; set; } = "";
    public int S10 { get; set; }
    public int S20 { get; set; }
    public int S30 { get; set; }
    public int S40 { get; set; }
    public int S50 { get; set; }
    public int S60 { get; set; }
    public int Total { get; set; }
}

// ---------------------------------------------------------------- 확인요청
public sealed class RequestListRow
{
    public int TotalCnt { get; set; }
    public int Seq { get; set; }
    public int RequestNo { get; set; }
    public DateTime RequestDt { get; set; }
    public string Title { get; set; } = "";
    public string UserNm { get; set; } = "";
    public string? CompanyNm { get; set; }
    public string StatusCd { get; set; } = "";
    public string? StatusNm { get; set; }
    public string? AssigneeNm { get; set; }
    public int CommentCnt { get; set; }
}

public sealed class RequestSearch
{
    public DateTime? FromDt { get; set; }
    public DateTime? ToDt { get; set; }
    public string? StatusCd { get; set; }
    public string? Keyword { get; set; }
    public int Page { get; set; } = 1;
}

public sealed class RequestDetail
{
    public int RequestNo { get; set; }
    public DateTime RequestDt { get; set; } = DateTime.Today;
    public int CompanyId { get; set; }
    public string? CompanyNm { get; set; }
    public string UserId { get; set; } = "";
    public string UserNm { get; set; } = "";
    public string Title { get; set; } = "";
    public string? Content { get; set; }
    public string StatusCd { get; set; } = RequestStatus.Received;
    public string? StatusNm { get; set; }
    public int? AssigneeCompanyId { get; set; }
    public string? AssigneeUserId { get; set; }
    public string? AssigneeNm { get; set; }
    public DateTime? CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class RecentDoc
{
    public int RequestNo { get; set; }
    public string Title { get; set; } = "";
    public DateTime RequestDt { get; set; }
    public string StatusCd { get; set; } = "";
    public string? StatusNm { get; set; }
    public DateTime ViewedAt { get; set; }
}

public sealed class ConfirmRow
{
    public string UserId { get; set; } = "";
    public string UserNm { get; set; } = "";
    public DateTime ConfirmedAt { get; set; }
}

public sealed class HistRow
{
    public string StatusCd { get; set; } = "";
    public string? StatusNm { get; set; }
    public string UserNm { get; set; } = "";
    public DateTime CreatedAt { get; set; }
}

public sealed class CommentRow
{
    public int CommentNo { get; set; }
    public int CompanyId { get; set; }
    public string UserId { get; set; } = "";
    public string UserNm { get; set; } = "";
    public string? CompanyNm { get; set; }
    public string? CompanyType { get; set; }
    public string Content { get; set; } = "";
    /// <summary>첨부 이미지 경로 ('|' 구분)</summary>
    public string? Images { get; set; }
    public DateTime CreatedAt { get; set; }

    public string[] ImageList => string.IsNullOrEmpty(Images) ? [] : Images.Split('|', StringSplitOptions.RemoveEmptyEntries);
}

public sealed class RequestDetailVm
{
    public RequestDetail Item { get; init; } = new();
    public bool IsNew => Item.RequestNo == 0;
    public bool CanEdit { get; init; }
    public bool CanDelete { get; init; }
    public bool CanManageStatus { get; init; }   // 관리사 상태 변경
    public bool CanInspect { get; init; }        // 고객사 검수
    public IReadOnlyList<ConfirmRow> Confirms { get; init; } = [];
    public IReadOnlyList<HistRow> Histories { get; init; } = [];
    public IReadOnlyList<RecentDoc> RecentDocs { get; init; } = [];
    public IReadOnlyList<ManagerUser> Managers { get; init; } = [];
    public CommentsVm Comments { get; init; } = new();
}

public sealed class RequestSaveInput
{
    public int RequestNo { get; set; }
    public DateTime? RequestDt { get; set; }
    public string Title { get; set; } = "";
    public string? Content { get; set; }
}

public sealed class StatusInput
{
    public int RequestNo { get; set; }
    public string StatusCd { get; set; } = "";
}

public sealed class AssigneeInput
{
    public int RequestNo { get; set; }
    public string? Assignee { get; set; }   // "회사ID|사용자ID"
}

// ---------------------------------------------------------------- 일반문의
public sealed class InquiryListRow
{
    public int TotalCnt { get; set; }
    public int Seq { get; set; }
    public int InquiryNo { get; set; }
    public DateTime InquiryDt { get; set; }
    public string SecretYn { get; set; } = "N";
    public string UserNm { get; set; } = "";
    public string? CompanyNm { get; set; }
    public DateTime CreatedAt { get; set; }
    public int CanView { get; set; }
    public int CommentCnt { get; set; }
    public string Title { get; set; } = "";
}

public sealed class InquiryDetail
{
    public int InquiryNo { get; set; }
    public DateTime InquiryDt { get; set; } = DateTime.Today;
    public int CompanyId { get; set; }
    public string? CompanyNm { get; set; }
    public string UserId { get; set; } = "";
    public string UserNm { get; set; } = "";
    public string Title { get; set; } = "";
    public string? Content { get; set; }
    public string SecretYn { get; set; } = "N";
    public DateTime? CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class InquiryDetailVm
{
    public InquiryDetail Item { get; init; } = new();
    public bool IsNew => Item.InquiryNo == 0;
    public bool CanEdit { get; init; }
    public bool CanDelete { get; init; }
    public CommentsVm Comments { get; init; } = new();
}

public sealed class InquirySaveInput
{
    public int InquiryNo { get; set; }
    public string Title { get; set; } = "";
    public string? Content { get; set; }
    public bool Secret { get; set; }
}

// ---------------------------------------------------------------- 댓글
public sealed class CommentsVm
{
    public string BoardType { get; init; } = "R";
    public int RefNo { get; init; }
    public bool CanWrite { get; init; }
    public IReadOnlyList<CommentRow> Items { get; init; } = [];
}

public sealed class CommentInput
{
    public string BoardType { get; set; } = "R";
    public int RefNo { get; set; }
    public string Content { get; set; } = "";
    /// <summary>/File/UploadImage 로 업로드한 이미지 경로</summary>
    public List<string>? Images { get; set; }
}
