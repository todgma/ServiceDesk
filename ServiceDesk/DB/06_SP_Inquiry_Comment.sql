/* =============================================================
   Service Desk - 06. 일반문의 / 댓글 SP
   비밀글 : 등록자 본인 + 관리사 사용자만 조회 가능
   ============================================================= */
USE ServiceDesk;
GO

/* 문의 목록 (비밀글은 권한 없는 사용자에게 제목 마스킹) */
CREATE OR ALTER PROCEDURE dbo.usp_Inquiry_List
    @LOGIN_COMPANY_ID    INT,
    @LOGIN_USER_ID       VARCHAR(50),
    @LOGIN_COMPANY_TYPE  CHAR(1),
    @KEYWORD             NVARCHAR(100) = NULL,
    @PAGE                INT = 1,
    @PAGE_SIZE           INT = 20
AS
BEGIN
    SET NOCOUNT ON;
    IF @PAGE < 1 SET @PAGE = 1;
    IF @PAGE_SIZE NOT BETWEEN 1 AND 200 SET @PAGE_SIZE = 20;
    SET @KEYWORD = NULLIF(LTRIM(RTRIM(@KEYWORD)), N'');

    ;WITH T AS (
        SELECT i.INQUIRY_NO, i.INQUIRY_DT, i.SECRET_YN, i.USER_NM, c.COMPANY_NM, i.CREATED_AT,
               CASE WHEN i.SECRET_YN = 'N' OR @LOGIN_COMPANY_TYPE = 'M'
                         OR (i.COMPANY_ID = @LOGIN_COMPANY_ID AND i.USER_ID = @LOGIN_USER_ID)
                    THEN 1 ELSE 0 END AS CAN_VIEW,
               i.TITLE,
               (SELECT COUNT(*) FROM dbo.TB_COMMENT m
                 WHERE m.BOARD_TYPE = 'I' AND m.REF_NO = i.INQUIRY_NO AND m.DEL_YN = 'N') AS COMMENT_CNT
          FROM dbo.TB_INQUIRY i
          LEFT JOIN dbo.TB_COMPANY c ON c.COMPANY_ID = i.COMPANY_ID
         WHERE i.DEL_YN = 'N'
    )
    SELECT COUNT(*) OVER () AS TOTAL_CNT,
           COUNT(*) OVER () - ROW_NUMBER() OVER (ORDER BY INQUIRY_NO DESC) + 1 AS SEQ,
           INQUIRY_NO, INQUIRY_DT, SECRET_YN, USER_NM, COMPANY_NM, CREATED_AT, CAN_VIEW, COMMENT_CNT,
           CASE WHEN CAN_VIEW = 1 THEN TITLE ELSE N'비밀글입니다.' END AS TITLE
      FROM T
     WHERE @KEYWORD IS NULL
        OR (CAN_VIEW = 1 AND TITLE LIKE N'%' + @KEYWORD + N'%')
        OR USER_NM LIKE N'%' + @KEYWORD + N'%'
        OR COMPANY_NM LIKE N'%' + @KEYWORD + N'%'
     ORDER BY INQUIRY_NO DESC
     OFFSET (@PAGE - 1) * @PAGE_SIZE ROWS FETCH NEXT @PAGE_SIZE ROWS ONLY;
END
GO

/* 문의 상세 */
CREATE OR ALTER PROCEDURE dbo.usp_Inquiry_Get
    @INQUIRY_NO          INT,
    @LOGIN_COMPANY_ID    INT,
    @LOGIN_USER_ID       VARCHAR(50),
    @LOGIN_COMPANY_TYPE  CHAR(1)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @SECRET CHAR(1), @CO INT, @UID VARCHAR(50);
    SELECT @SECRET = SECRET_YN, @CO = COMPANY_ID, @UID = USER_ID
      FROM dbo.TB_INQUIRY WHERE INQUIRY_NO = @INQUIRY_NO AND DEL_YN = 'N';

    IF @SECRET IS NULL
        THROW 50001, N'문의 내용을 찾을 수 없습니다.', 1;
    IF @SECRET = 'Y' AND @LOGIN_COMPANY_TYPE <> 'M' AND NOT (@CO = @LOGIN_COMPANY_ID AND @UID = @LOGIN_USER_ID)
        THROW 50001, N'비밀글은 작성자와 관리사만 조회할 수 있습니다.', 1;

    SELECT i.INQUIRY_NO, i.INQUIRY_DT, i.COMPANY_ID, c.COMPANY_NM, i.USER_ID, i.USER_NM,
           i.TITLE, i.CONTENT, i.SECRET_YN, i.CREATED_AT, i.UPDATED_AT
      FROM dbo.TB_INQUIRY i
      LEFT JOIN dbo.TB_COMPANY c ON c.COMPANY_ID = i.COMPANY_ID
     WHERE i.INQUIRY_NO = @INQUIRY_NO;
END
GO

/* 문의 저장 (@INQUIRY_NO = 0 신규, 문의일/등록자는 서버 기준 고정) */
CREATE OR ALTER PROCEDURE dbo.usp_Inquiry_Save
    @INQUIRY_NO        INT,
    @TITLE             NVARCHAR(200),
    @CONTENT           NVARCHAR(MAX),
    @SECRET_YN         CHAR(1),
    @LOGIN_COMPANY_ID  INT,
    @LOGIN_USER_ID     VARCHAR(50),
    @LOGIN_USER_NM     NVARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;
    SET @TITLE = LTRIM(RTRIM(@TITLE));
    IF ISNULL(@TITLE, N'') = N'' THROW 50001, N'제목을 입력하세요.', 1;
    IF @SECRET_YN NOT IN ('Y', 'N') SET @SECRET_YN = 'N';

    IF @INQUIRY_NO = 0
    BEGIN
        INSERT INTO dbo.TB_INQUIRY (INQUIRY_DT, COMPANY_ID, USER_ID, USER_NM, TITLE, CONTENT, SECRET_YN)
        VALUES (CAST(GETDATE() AS DATE), @LOGIN_COMPANY_ID, @LOGIN_USER_ID, @LOGIN_USER_NM, @TITLE, @CONTENT, @SECRET_YN);
        SET @INQUIRY_NO = SCOPE_IDENTITY();
    END
    ELSE
    BEGIN
        IF NOT EXISTS (SELECT 1 FROM dbo.TB_INQUIRY
                        WHERE INQUIRY_NO = @INQUIRY_NO AND DEL_YN = 'N'
                          AND COMPANY_ID = @LOGIN_COMPANY_ID AND USER_ID = @LOGIN_USER_ID)
            THROW 50001, N'등록자만 수정할 수 있습니다.', 1;

        UPDATE dbo.TB_INQUIRY
           SET TITLE = @TITLE, CONTENT = @CONTENT, SECRET_YN = @SECRET_YN, UPDATED_AT = SYSDATETIME()
         WHERE INQUIRY_NO = @INQUIRY_NO;
    END

    SELECT @INQUIRY_NO AS INQUIRY_NO;
END
GO

/* 문의 삭제 (등록자 또는 관리사) */
CREATE OR ALTER PROCEDURE dbo.usp_Inquiry_Delete
    @INQUIRY_NO          INT,
    @LOGIN_COMPANY_ID    INT,
    @LOGIN_USER_ID       VARCHAR(50),
    @LOGIN_COMPANY_TYPE  CHAR(1)
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.TB_INQUIRY
                    WHERE INQUIRY_NO = @INQUIRY_NO AND DEL_YN = 'N'
                      AND (@LOGIN_COMPANY_TYPE = 'M' OR (COMPANY_ID = @LOGIN_COMPANY_ID AND USER_ID = @LOGIN_USER_ID)))
        THROW 50001, N'삭제 권한이 없습니다.', 1;

    UPDATE dbo.TB_INQUIRY SET DEL_YN = 'Y', UPDATED_AT = SYSDATETIME() WHERE INQUIRY_NO = @INQUIRY_NO;
END
GO

/* -------------------------------------------------------------
   댓글
   ------------------------------------------------------------- */
CREATE OR ALTER PROCEDURE dbo.usp_Comment_List
    @BOARD_TYPE  CHAR(1),
    @REF_NO      INT
AS
BEGIN
    SET NOCOUNT ON;
    SELECT m.COMMENT_NO, m.COMPANY_ID, m.USER_ID, m.USER_NM, c.COMPANY_NM, c.COMPANY_TYPE,
           m.CONTENT, m.IMAGES, m.CREATED_AT
      FROM dbo.TB_COMMENT m
      LEFT JOIN dbo.TB_COMPANY c ON c.COMPANY_ID = m.COMPANY_ID
     WHERE m.BOARD_TYPE = @BOARD_TYPE AND m.REF_NO = @REF_NO AND m.DEL_YN = 'N'
     ORDER BY m.COMMENT_NO;
END
GO

/* 댓글 등록
   - 확인요청 : 요청 등록자와 동일 회사 사용자, 관리사 사용자
   - 일반문의 : 글 조회 권한이 있는 사용자 (비밀글 → 작성자, 관리사) */
CREATE OR ALTER PROCEDURE dbo.usp_Comment_Save
    @BOARD_TYPE          CHAR(1),
    @REF_NO              INT,
    @CONTENT             NVARCHAR(2000),
    @IMAGES              NVARCHAR(2000) = NULL,   -- 첨부 이미지 경로 ('|' 구분, 앱에서 경로 형식·존재 검증)
    @LOGIN_COMPANY_ID    INT,
    @LOGIN_USER_ID       VARCHAR(50),
    @LOGIN_USER_NM       NVARCHAR(50),
    @LOGIN_COMPANY_TYPE  CHAR(1)
AS
BEGIN
    SET NOCOUNT ON;
    SET @CONTENT = LTRIM(RTRIM(ISNULL(@CONTENT, N'')));
    SET @IMAGES = NULLIF(LTRIM(RTRIM(@IMAGES)), N'');
    IF @CONTENT = N'' AND @IMAGES IS NULL THROW 50001, N'댓글 내용을 입력하거나 이미지를 첨부하세요.', 1;

    IF @BOARD_TYPE = 'R'
    BEGIN
        IF NOT EXISTS (SELECT 1 FROM dbo.TB_REQUEST
                        WHERE REQUEST_NO = @REF_NO AND DEL_YN = 'N'
                          AND (@LOGIN_COMPANY_TYPE = 'M' OR COMPANY_ID = @LOGIN_COMPANY_ID))
            THROW 50001, N'요청 등록자와 같은 회사 사용자 또는 관리사 사용자만 댓글을 등록할 수 있습니다.', 1;
    END
    ELSE IF @BOARD_TYPE = 'I'
    BEGIN
        IF NOT EXISTS (SELECT 1 FROM dbo.TB_INQUIRY
                        WHERE INQUIRY_NO = @REF_NO AND DEL_YN = 'N'
                          AND (SECRET_YN = 'N' OR @LOGIN_COMPANY_TYPE = 'M'
                               OR (COMPANY_ID = @LOGIN_COMPANY_ID AND USER_ID = @LOGIN_USER_ID)))
            THROW 50001, N'댓글을 등록할 권한이 없습니다.', 1;
    END
    ELSE
        THROW 50001, N'잘못된 요청입니다.', 1;

    INSERT INTO dbo.TB_COMMENT (BOARD_TYPE, REF_NO, COMPANY_ID, USER_ID, USER_NM, CONTENT, IMAGES)
    VALUES (@BOARD_TYPE, @REF_NO, @LOGIN_COMPANY_ID, @LOGIN_USER_ID, @LOGIN_USER_NM, @CONTENT, @IMAGES);

    SELECT CAST(SCOPE_IDENTITY() AS INT) AS COMMENT_NO;
END
GO

/* 댓글 삭제 (작성자 또는 관리사) */
CREATE OR ALTER PROCEDURE dbo.usp_Comment_Delete
    @COMMENT_NO          INT,
    @LOGIN_COMPANY_ID    INT,
    @LOGIN_USER_ID       VARCHAR(50),
    @LOGIN_COMPANY_TYPE  CHAR(1)
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.TB_COMMENT
                    WHERE COMMENT_NO = @COMMENT_NO AND DEL_YN = 'N'
                      AND (@LOGIN_COMPANY_TYPE = 'M' OR (COMPANY_ID = @LOGIN_COMPANY_ID AND USER_ID = @LOGIN_USER_ID)))
        THROW 50001, N'삭제 권한이 없습니다.', 1;

    UPDATE dbo.TB_COMMENT SET DEL_YN = 'Y' WHERE COMMENT_NO = @COMMENT_NO;
END
GO
