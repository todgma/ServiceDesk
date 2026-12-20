using Ganss.Xss;

namespace ServiceDesk.Infrastructure;

/// <summary>
/// 에디터(HTML) 본문 XSS 방지. 서식/표/이미지는 허용하고 스크립트, 이벤트 속성 등은 제거합니다.
/// </summary>
public sealed class ContentSanitizer
{
    private readonly HtmlSanitizer _sanitizer;

    public ContentSanitizer()
    {
        _sanitizer = new HtmlSanitizer();
        _sanitizer.AllowedSchemes.Add("data");          // 붙여넣기 이미지 (data:image/...)
        _sanitizer.AllowedTags.Add("colgroup");
        _sanitizer.AllowedTags.Add("col");
        foreach (var a in new[] { "colspan", "rowspan", "align", "valign", "width", "height", "border" })
            _sanitizer.AllowedAttributes.Add(a);
        foreach (var p in new[] { "vertical-align", "text-align", "background-color", "border", "border-collapse",
                                  "width", "height", "min-width", "max-width", "padding", "color", "font-size",
                                  "font-weight", "font-style", "text-decoration" })
            _sanitizer.AllowedCssProperties.Add(p);
        // 축약 속성(border, padding)은 파서가 개별 속성으로 펼치므로 개별 속성도 허용
        foreach (var side in new[] { "top", "right", "bottom", "left" })
        {
            _sanitizer.AllowedCssProperties.Add($"padding-{side}");
            _sanitizer.AllowedCssProperties.Add($"border-{side}");
            foreach (var part in new[] { "width", "style", "color" })
                _sanitizer.AllowedCssProperties.Add($"border-{side}-{part}");
        }
        foreach (var p in new[] { "border-width", "border-style", "border-color", "border-spacing", "background" })
            _sanitizer.AllowedCssProperties.Add(p);

        // data: 스킴은 <img> 의 이미지 데이터에만 허용
        _sanitizer.FilterUrl += (_, e) =>
        {
            if (e.OriginalUrl.StartsWith("data:", StringComparison.OrdinalIgnoreCase)
                && !(e.Tag.TagName == "IMG" && e.OriginalUrl.StartsWith("data:image/", StringComparison.OrdinalIgnoreCase)
                     && !e.OriginalUrl.StartsWith("data:image/svg", StringComparison.OrdinalIgnoreCase)))
            {
                e.SanitizedUrl = null;
            }
        };
    }

    public string Sanitize(string? html) => string.IsNullOrWhiteSpace(html) ? "" : _sanitizer.Sanitize(html);
}
