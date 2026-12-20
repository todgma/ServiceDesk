using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace ServiceDesk.Infrastructure;

/// <summary>업무 오류(BizException)를 { ok:false, message } JSON 으로 변환</summary>
public sealed class BizExceptionFilter : IExceptionFilter
{
    public void OnException(ExceptionContext context)
    {
        if (context.Exception is not BizException ex) return;
        context.Result = new BadRequestObjectResult(new { ok = false, message = ex.Message });
        context.ExceptionHandled = true;
    }
}
