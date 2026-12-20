/* =============================================================
   Service Desk - 03. 공통 / 인증 SP
   업무 오류는 THROW 50001 로 반환 → 화면에 메시지 그대로 표시
   ============================================================= */
USE ServiceDesk;
GO

/* 공통코드 조회 */
CREATE OR ALTER PROCEDURE dbo.usp_Code_List
    @GRP_CD VARCHAR(20)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT CD, CD_NM
      FROM dbo.TB_CODE
     WHERE GRP_CD = @GRP_CD AND USE_YN = 'Y'
     ORDER BY SORT_NO, CD;
END
GO

/* 로그인 사용자 조회 (비밀번호 해시 검증은 애플리케이션에서 수행) */
CREATE OR ALTER PROCEDURE dbo.usp_Auth_GetUser
    @USER_ID VARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT u.COMPANY_ID, u.USER_ID, u.USER_NM, u.PASSWORD_HASH, u.USER_ROLE,
           c.COMPANY_NM, c.COMPANY_TYPE
      FROM dbo.TB_USER u
      JOIN dbo.TB_COMPANY c ON c.COMPANY_ID = u.COMPANY_ID
     WHERE u.USER_ID = @USER_ID;
END
GO

/* 로그인 성공 처리 (최종 로그인 일시, 해시 재암호화 시 갱신) */
CREATE OR ALTER PROCEDURE dbo.usp_Auth_LoginSuccess
    @COMPANY_ID     INT,
    @USER_ID        VARCHAR(50),
    @PASSWORD_HASH  VARCHAR(256) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.TB_USER
       SET LAST_LOGIN_AT = SYSDATETIME(),
           PASSWORD_HASH = ISNULL(@PASSWORD_HASH, PASSWORD_HASH)
     WHERE COMPANY_ID = @COMPANY_ID AND USER_ID = @USER_ID;
END
GO

/* 비밀번호 변경 (본인) */
CREATE OR ALTER PROCEDURE dbo.usp_Auth_ChangePassword
    @COMPANY_ID     INT,
    @USER_ID        VARCHAR(50),
    @PASSWORD_HASH  VARCHAR(256)
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.TB_USER
       SET PASSWORD_HASH = @PASSWORD_HASH,
           UPDATED_AT = SYSDATETIME(), UPDATED_BY = @USER_ID
     WHERE COMPANY_ID = @COMPANY_ID AND USER_ID = @USER_ID;
END
GO

/* 전체 사용자 수 (최초 실행 시 기본 관리자 생성 여부 판단) */
CREATE OR ALTER PROCEDURE dbo.usp_Auth_UserCount
AS
BEGIN
    SET NOCOUNT ON;
    SELECT COUNT(*) AS CNT FROM dbo.TB_USER;
END
GO

/* 최초 실행 시 기본 관리사 + 관리자 생성 */
CREATE OR ALTER PROCEDURE dbo.usp_Auth_Bootstrap
    @COMPANY_NM     NVARCHAR(100),
    @USER_ID        VARCHAR(50),
    @USER_NM        NVARCHAR(50),
    @PASSWORD_HASH  VARCHAR(256)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF EXISTS (SELECT 1 FROM dbo.TB_USER) RETURN;

    BEGIN TRAN;
        DECLARE @COMPANY_ID INT = (SELECT TOP 1 COMPANY_ID FROM dbo.TB_COMPANY WHERE COMPANY_TYPE = 'M' ORDER BY COMPANY_ID);
        IF @COMPANY_ID IS NULL
        BEGIN
            INSERT INTO dbo.TB_COMPANY (COMPANY_NM, COMPANY_TYPE, CREATED_BY) VALUES (@COMPANY_NM, 'M', 'system');
            SET @COMPANY_ID = SCOPE_IDENTITY();
        END
        INSERT INTO dbo.TB_USER (COMPANY_ID, USER_ID, USER_NM, PASSWORD_HASH, USER_ROLE, CREATED_BY)
        VALUES (@COMPANY_ID, @USER_ID, @USER_NM, @PASSWORD_HASH, 'A', 'system');
    COMMIT;
END
GO
