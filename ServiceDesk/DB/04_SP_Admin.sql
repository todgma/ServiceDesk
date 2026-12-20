/* =============================================================
   Service Desk - 04. 관리자 > 사용자관리 SP
   ============================================================= */
USE ServiceDesk;
GO

/* 사용자관리 권한 범위
   - 관리사 관리자 : 모든 회사 (반환 0)
   - 고객사 관리자 : 본인 회사만 (반환 본인 COMPANY_ID)
   - 그 외         : 권한 없음 (반환 NULL)
   세션(쿠키) 값이 아니라 DB 의 현재 권한으로 판정 */
CREATE OR ALTER FUNCTION dbo.fn_UserAdminScope (@LOGIN_COMPANY_ID INT, @LOGIN_USER_ID VARCHAR(50))
RETURNS INT
AS
BEGIN
    DECLARE @SCOPE INT;
    SELECT @SCOPE = CASE WHEN c.COMPANY_TYPE = 'M' THEN 0 ELSE c.COMPANY_ID END
      FROM dbo.TB_USER u
      JOIN dbo.TB_COMPANY c ON c.COMPANY_ID = u.COMPANY_ID
     WHERE u.COMPANY_ID = @LOGIN_COMPANY_ID AND u.USER_ID = @LOGIN_USER_ID AND u.USER_ROLE = 'A';
    RETURN @SCOPE;
END
GO

/* 회사 목록 (고객사 관리자는 본인 회사만) */
CREATE OR ALTER PROCEDURE dbo.usp_Company_List
    @LOGIN_COMPANY_ID INT,
    @LOGIN_USER_ID    VARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @SCOPE INT = dbo.fn_UserAdminScope(@LOGIN_COMPANY_ID, @LOGIN_USER_ID);
    IF @SCOPE IS NULL THROW 50001, N'사용자관리 권한이 없습니다.', 1;

    SELECT c.COMPANY_ID, c.COMPANY_NM, c.COMPANY_TYPE,
           (SELECT COUNT(*) FROM dbo.TB_USER u WHERE u.COMPANY_ID = c.COMPANY_ID) AS USER_CNT
      FROM dbo.TB_COMPANY c
     WHERE @SCOPE = 0 OR c.COMPANY_ID = @SCOPE
     ORDER BY CASE c.COMPANY_TYPE WHEN 'M' THEN 0 ELSE 1 END, c.COMPANY_NM;
END
GO

/* 회사 저장 (@COMPANY_ID = 0 : 신규) → 저장된 COMPANY_ID 반환 */
CREATE OR ALTER PROCEDURE dbo.usp_Company_Save
    @COMPANY_ID     INT,
    @COMPANY_NM     NVARCHAR(100),
    @COMPANY_TYPE   CHAR(1),
    @LOGIN_USER_ID  VARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;
    SET @COMPANY_NM = LTRIM(RTRIM(@COMPANY_NM));

    IF ISNULL(@COMPANY_NM, N'') = N''
        THROW 50001, N'회사명을 입력하세요.', 1;
    IF @COMPANY_TYPE NOT IN ('M', 'C')
        THROW 50001, N'회사구분을 선택하세요.', 1;
    IF EXISTS (SELECT 1 FROM dbo.TB_COMPANY WHERE COMPANY_NM = @COMPANY_NM AND COMPANY_ID <> @COMPANY_ID)
        THROW 50001, N'이미 등록된 회사명입니다.', 1;

    IF @COMPANY_ID = 0
    BEGIN
        INSERT INTO dbo.TB_COMPANY (COMPANY_NM, COMPANY_TYPE, CREATED_BY)
        VALUES (@COMPANY_NM, @COMPANY_TYPE, @LOGIN_USER_ID);
        SET @COMPANY_ID = SCOPE_IDENTITY();
    END
    ELSE
    BEGIN
        IF NOT EXISTS (SELECT 1 FROM dbo.TB_COMPANY WHERE COMPANY_ID = @COMPANY_ID)
            THROW 50001, N'회사 정보를 찾을 수 없습니다.', 1;

        /* 관리사 → 고객사 변경 시 관리사가 하나도 남지 않는 경우 방지 */
        IF @COMPANY_TYPE = 'C'
           AND NOT EXISTS (SELECT 1 FROM dbo.TB_COMPANY WHERE COMPANY_TYPE = 'M' AND COMPANY_ID <> @COMPANY_ID)
            THROW 50001, N'관리사는 최소 1개 이상 존재해야 합니다.', 1;

        UPDATE dbo.TB_COMPANY
           SET COMPANY_NM = @COMPANY_NM, COMPANY_TYPE = @COMPANY_TYPE,
               UPDATED_AT = SYSDATETIME(), UPDATED_BY = @LOGIN_USER_ID
         WHERE COMPANY_ID = @COMPANY_ID;
    END

    SELECT @COMPANY_ID AS COMPANY_ID;
END
GO

/* 회사 삭제 (하위 사용자 포함 전체 삭제) */
CREATE OR ALTER PROCEDURE dbo.usp_Company_Delete
    @COMPANY_ID        INT,
    @LOGIN_COMPANY_ID  INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF @COMPANY_ID = @LOGIN_COMPANY_ID
        THROW 50001, N'로그인한 사용자의 회사는 삭제할 수 없습니다.', 1;

    BEGIN TRAN;
        DELETE FROM dbo.TB_RECENT_DOC WHERE COMPANY_ID = @COMPANY_ID;
        DELETE FROM dbo.TB_USER       WHERE COMPANY_ID = @COMPANY_ID;
        DELETE FROM dbo.TB_COMPANY    WHERE COMPANY_ID = @COMPANY_ID;
    COMMIT;
END
GO

/* 사용자 목록 */
CREATE OR ALTER PROCEDURE dbo.usp_User_List
    @COMPANY_ID       INT,
    @LOGIN_COMPANY_ID INT,
    @LOGIN_USER_ID    VARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;
    IF dbo.fn_UserAdminScope(@LOGIN_COMPANY_ID, @LOGIN_USER_ID) NOT IN (0, @COMPANY_ID)
       OR dbo.fn_UserAdminScope(@LOGIN_COMPANY_ID, @LOGIN_USER_ID) IS NULL
        THROW 50001, N'해당 회사의 사용자를 관리할 권한이 없습니다.', 1;
    SELECT COMPANY_ID, USER_ID, USER_NM, USER_ROLE, LAST_LOGIN_AT
      FROM dbo.TB_USER
     WHERE COMPANY_ID = @COMPANY_ID
     ORDER BY USER_ID;
END
GO

/* 사용자 저장 (@MODE  I: 신규, U: 수정 / 수정 시 @PASSWORD_HASH NULL 이면 기존 비밀번호 유지) */
CREATE OR ALTER PROCEDURE dbo.usp_User_Save
    @MODE           CHAR(1),
    @COMPANY_ID     INT,
    @USER_ID        VARCHAR(50),
    @USER_NM        NVARCHAR(50),
    @PASSWORD_HASH  VARCHAR(256) = NULL,
    @USER_ROLE      CHAR(1),
    @LOGIN_COMPANY_ID INT,
    @LOGIN_USER_ID  VARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;
    IF dbo.fn_UserAdminScope(@LOGIN_COMPANY_ID, @LOGIN_USER_ID) NOT IN (0, @COMPANY_ID)
       OR dbo.fn_UserAdminScope(@LOGIN_COMPANY_ID, @LOGIN_USER_ID) IS NULL
        THROW 50001, N'해당 회사의 사용자를 관리할 권한이 없습니다.', 1;
    SET @USER_ID = LTRIM(RTRIM(@USER_ID));
    SET @USER_NM = LTRIM(RTRIM(@USER_NM));

    IF ISNULL(@USER_ID, '') = ''   THROW 50001, N'ID를 입력하세요.', 1;
    IF ISNULL(@USER_NM, N'') = N'' THROW 50001, N'이름을 입력하세요.', 1;
    IF @USER_ROLE NOT IN ('A', 'U') THROW 50001, N'구분을 선택하세요.', 1;
    IF NOT EXISTS (SELECT 1 FROM dbo.TB_COMPANY WHERE COMPANY_ID = @COMPANY_ID)
        THROW 50001, N'회사를 먼저 저장하세요.', 1;

    IF @MODE = 'I'
    BEGIN
        IF ISNULL(@PASSWORD_HASH, '') = '' THROW 50001, N'비밀번호를 입력하세요.', 1;
        IF EXISTS (SELECT 1 FROM dbo.TB_USER WHERE USER_ID = @USER_ID)
            THROW 50001, N'이미 사용 중인 ID입니다.', 1;

        INSERT INTO dbo.TB_USER (COMPANY_ID, USER_ID, USER_NM, PASSWORD_HASH, USER_ROLE, CREATED_BY)
        VALUES (@COMPANY_ID, @USER_ID, @USER_NM, @PASSWORD_HASH, @USER_ROLE, @LOGIN_USER_ID);
    END
    ELSE
    BEGIN
        IF NOT EXISTS (SELECT 1 FROM dbo.TB_USER WHERE COMPANY_ID = @COMPANY_ID AND USER_ID = @USER_ID)
            THROW 50001, N'사용자 정보를 찾을 수 없습니다.', 1;
        /* 본인을 사용자로 바꾸면 관리 권한을 잃으므로 차단 */
        IF @COMPANY_ID = @LOGIN_COMPANY_ID AND @USER_ID = @LOGIN_USER_ID AND @USER_ROLE <> 'A'
            THROW 50001, N'본인 계정의 구분(관리자)은 변경할 수 없습니다.', 1;

        UPDATE dbo.TB_USER
           SET USER_NM = @USER_NM,
               USER_ROLE = @USER_ROLE,
               PASSWORD_HASH = CASE WHEN ISNULL(@PASSWORD_HASH, '') = '' THEN PASSWORD_HASH ELSE @PASSWORD_HASH END,
               UPDATED_AT = SYSDATETIME(), UPDATED_BY = @LOGIN_USER_ID
         WHERE COMPANY_ID = @COMPANY_ID AND USER_ID = @USER_ID;
    END

    SELECT @COMPANY_ID AS COMPANY_ID, @USER_ID AS USER_ID;
END
GO

/* 사용자 삭제 */
CREATE OR ALTER PROCEDURE dbo.usp_User_Delete
    @COMPANY_ID        INT,
    @USER_ID           VARCHAR(50),
    @LOGIN_COMPANY_ID  INT,
    @LOGIN_USER_ID     VARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF dbo.fn_UserAdminScope(@LOGIN_COMPANY_ID, @LOGIN_USER_ID) NOT IN (0, @COMPANY_ID)
       OR dbo.fn_UserAdminScope(@LOGIN_COMPANY_ID, @LOGIN_USER_ID) IS NULL
        THROW 50001, N'해당 회사의 사용자를 관리할 권한이 없습니다.', 1;
    IF @COMPANY_ID = @LOGIN_COMPANY_ID AND @USER_ID = @LOGIN_USER_ID
        THROW 50001, N'로그인한 본인 계정은 삭제할 수 없습니다.', 1;

    BEGIN TRAN;
        DELETE FROM dbo.TB_RECENT_DOC WHERE COMPANY_ID = @COMPANY_ID AND USER_ID = @USER_ID;
        DELETE FROM dbo.TB_USER       WHERE COMPANY_ID = @COMPANY_ID AND USER_ID = @USER_ID;
    COMMIT;
END
GO

/* 관리사 사용자 목록 (담당자 선택용) */
CREATE OR ALTER PROCEDURE dbo.usp_User_ManagerList
AS
BEGIN
    SET NOCOUNT ON;
    SELECT u.COMPANY_ID, u.USER_ID, u.USER_NM, c.COMPANY_NM
      FROM dbo.TB_USER u
      JOIN dbo.TB_COMPANY c ON c.COMPANY_ID = u.COMPANY_ID
     WHERE c.COMPANY_TYPE = 'M'
     ORDER BY u.USER_NM;
END
GO
