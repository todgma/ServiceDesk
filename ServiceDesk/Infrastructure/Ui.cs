using System.Net;
using Microsoft.AspNetCore.Html;
using ServiceDesk.Models;

namespace ServiceDesk.Infrastructure;

/// <summary>뷰 공통 HTML 헬퍼</summary>
public static class Ui
{
    public static IHtmlContent Status(string? cd, string? nm = null, bool large = false)
        => new HtmlString($"<span class=\"status{(large ? " lg" : "")}\" data-st=\"{WebUtility.HtmlEncode(cd)}\">{WebUtility.HtmlEncode(nm ?? RequestStatus.Name(cd))}</span>");

    public static string Initial(string? name) => string.IsNullOrEmpty(name) ? "?" : name[..1];

    public static string Ago(DateTime t)
    {
        var d = DateTime.Now - t;
        if (d.TotalMinutes < 1) return "방금 전";
        if (d.TotalHours < 1) return $"{(int)d.TotalMinutes}분 전";
        if (d.TotalDays < 1) return $"{(int)d.TotalHours}시간 전";
        if (d.TotalDays < 7) return $"{(int)d.TotalDays}일 전";
        return t.ToString("yyyy-MM-dd");
    }
}
