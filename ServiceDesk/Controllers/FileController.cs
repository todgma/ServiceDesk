using Microsoft.AspNetCore.Mvc;
using ServiceDesk.Infrastructure;

namespace ServiceDesk.Controllers;

/// <summary>에디터 이미지 업로드 (wwwroot/uploads/yyyyMM/)</summary>
public sealed class FileController(IWebHostEnvironment env, IConfiguration config) : Controller
{
    private static readonly Dictionary<string, byte[][]> Signatures = new()
    {
        [".png"] = [[0x89, 0x50, 0x4E, 0x47]],
        [".jpg"] = [[0xFF, 0xD8, 0xFF]],
        [".jpeg"] = [[0xFF, 0xD8, 0xFF]],
        [".gif"] = [[0x47, 0x49, 0x46, 0x38]],
        [".webp"] = [[0x52, 0x49, 0x46, 0x46]],
        [".bmp"] = [[0x42, 0x4D]]
    };

    [HttpPost]
    [RequestSizeLimit(20 * 1024 * 1024)]
    public async Task<IActionResult> UploadImage(IFormFile file)
    {
        var max = config.GetValue("Upload:MaxImageBytes", 10L * 1024 * 1024);
        if (file == null || file.Length == 0) throw new BizException("업로드할 파일이 없습니다.");
        if (file.Length > max) throw new BizException($"이미지는 {max / 1024 / 1024}MB 이하만 업로드할 수 있습니다.");

        var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (string.IsNullOrEmpty(ext) && file.ContentType.StartsWith("image/"))
            ext = "." + file.ContentType[6..].Replace("jpeg", "jpg");
        if (!Signatures.TryGetValue(ext, out var sigs)) throw new BizException("이미지 파일(png, jpg, gif, webp, bmp)만 업로드할 수 있습니다.");

        // 파일 시그니처 검사 (확장자 위조 방지)
        var head = new byte[8];
        await using (var s = file.OpenReadStream()) _ = await s.ReadAsync(head);
        if (!sigs.Any(sig => head.AsSpan(0, sig.Length).SequenceEqual(sig)))
            throw new BizException("올바른 이미지 파일이 아닙니다.");

        var folder = DateTime.Now.ToString("yyyyMM");
        var dir = Path.Combine(env.WebRootPath, "uploads", folder);
        Directory.CreateDirectory(dir);
        var name = $"{Guid.NewGuid():N}{ext}";
        await using (var fs = System.IO.File.Create(Path.Combine(dir, name)))
            await file.CopyToAsync(fs);

        return Json(new { ok = true, url = $"/uploads/{folder}/{name}" });
    }
}
