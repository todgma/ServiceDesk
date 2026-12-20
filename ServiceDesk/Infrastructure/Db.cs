using System.Data;
using Dapper;
using Microsoft.Data.SqlClient;

namespace ServiceDesk.Infrastructure;

/// <summary>
/// 저장 프로시저 전용 DB 접근 클래스.
/// 시스템에서는 SQL 문을 직접 작성하지 않고 SP 이름 + 파라미터만 전달합니다.
/// SP 의 THROW 50001 (업무 오류) 은 <see cref="BizException"/> 으로 변환됩니다.
/// </summary>
public sealed class Db(IConfiguration config)
{
    private readonly string _connStr = config.GetConnectionString("ServiceDesk") is { Length: > 0 } cs ? cs
        : throw new InvalidOperationException("ConnectionStrings:ServiceDesk 가 설정되지 않았습니다. appsettings.Local.example.json 을 appsettings.Local.json 으로 복사해 DB 연결 정보를 입력하세요.");

    static Db()
    {
        // COMPANY_ID → CompanyId 매핑
        DefaultTypeMap.MatchNamesWithUnderscores = true;
    }

    private SqlConnection Open() => new(_connStr);

    public Task<IEnumerable<T>> ListAsync<T>(string sp, object? param = null)
        => Run(c => c.QueryAsync<T>(sp, param, commandType: CommandType.StoredProcedure));

    public Task<T?> GetAsync<T>(string sp, object? param = null)
        => Run(c => c.QueryFirstOrDefaultAsync<T>(sp, param, commandType: CommandType.StoredProcedure));

    public Task<int> ExecAsync(string sp, object? param = null)
        => Run(c => c.ExecuteAsync(sp, param, commandType: CommandType.StoredProcedure));

    private async Task<T> Run<T>(Func<SqlConnection, Task<T>> work)
    {
        try
        {
            await using var conn = Open();
            return await work(conn);
        }
        catch (SqlException ex) when (ex.Number == 50001)
        {
            throw new BizException(ex.Message);
        }
    }
}

/// <summary>사용자에게 그대로 보여줄 수 있는 업무 오류</summary>
public sealed class BizException(string message) : Exception(message);
