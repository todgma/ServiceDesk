/* =============================================================
   Service Desk - 02. 테이블 생성
   ============================================================= */
USE ServiceDesk;
GO

/* -------------------------------------------------------------
   공통코드
   ------------------------------------------------------------- */
IF OBJECT_ID(N'dbo.TB_CODE', N'U') IS NULL
CREATE TABLE dbo.TB_CODE (
    GRP_CD      VARCHAR(20)    NOT NULL,   -- 코드그룹 (REQ_STATUS, COMPANY_TYPE, USER_ROLE)
    CD          VARCHAR(10)    NOT NULL,   -- 코드
    CD_NM       NVARCHAR(50)   NOT NULL,   -- 코드명
    SORT_NO     INT            NOT NULL CONSTRAINT DF_TB_CODE_SORT DEFAULT (0),
    USE_YN      CHAR(1)        NOT NULL CONSTRAINT DF_TB_CODE_USE  DEFAULT ('Y'),
    CONSTRAINT PK_TB_CODE PRIMARY KEY (GRP_CD, CD)
);
GO

/* -------------------------------------------------------------
   회사 (Key: COMPANY_ID - Identity Index)
   ------------------------------------------------------------- */
IF OBJECT_ID(N'dbo.TB_COMPANY', N'U') IS NULL
CREATE TABLE dbo.TB_COMPANY (
    COMPANY_ID    INT IDENTITY(1,1) NOT NULL,
    COMPANY_NM    NVARCHAR(100)     NOT NULL,
    COMPANY_TYPE  CHAR(1)           NOT NULL,   -- M: 관리사, C: 고객사
    CREATED_AT    DATETIME2(0)      NOT NULL CONSTRAINT DF_TB_COMPANY_CREATED DEFAULT (SYSDATETIME()),
    CREATED_BY    VARCHAR(50)       NULL,
    UPDATED_AT    DATETIME2(0)      NULL,
    UPDATED_BY    VARCHAR(50)       NULL,
    CONSTRAINT PK_TB_COMPANY PRIMARY KEY (COMPANY_ID),
    CONSTRAINT CK_TB_COMPANY_TYPE CHECK (COMPANY_TYPE IN ('M', 'C'))
);
GO

/* -------------------------------------------------------------
   사용자 (Key: COMPANY_ID + USER_ID)
   - 로그인 ID 로 사용되므로 USER_ID 는 전체에서 유일 (UX 인덱스)
   - PASSWORD_HASH : PBKDF2-SHA256 (salt 포함) 해시 문자열
   ------------------------------------------------------------- */
IF OBJECT_ID(N'dbo.TB_USER', N'U') IS NULL
CREATE TABLE dbo.TB_USER (
    COMPANY_ID     INT            NOT NULL,
    USER_ID        VARCHAR(50)    NOT NULL,
    USER_NM        NVARCHAR(50)   NOT NULL,
    PASSWORD_HASH  VARCHAR(256)   NOT NULL,
    USER_ROLE      CHAR(1)        NOT NULL,   -- A: 관리자, U: 사용자
    LAST_LOGIN_AT  DATETIME2(0)   NULL,
    CREATED_AT     DATETIME2(0)   NOT NULL CONSTRAINT DF_TB_USER_CREATED DEFAULT (SYSDATETIME()),
    CREATED_BY     VARCHAR(50)    NULL,
    UPDATED_AT     DATETIME2(0)   NULL,
    UPDATED_BY     VARCHAR(50)    NULL,
    CONSTRAINT PK_TB_USER PRIMARY KEY (COMPANY_ID, USER_ID),
    CONSTRAINT FK_TB_USER_COMPANY FOREIGN KEY (COMPANY_ID) REFERENCES dbo.TB_COMPANY (COMPANY_ID),
    CONSTRAINT CK_TB_USER_ROLE CHECK (USER_ROLE IN ('A', 'U'))
);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'UX_TB_USER_USER_ID')
    CREATE UNIQUE INDEX UX_TB_USER_USER_ID ON dbo.TB_USER (USER_ID);
GO

/* -------------------------------------------------------------
   확인요청
   STATUS_CD : 10 접수, 20 검토중, 30 확인요청, 40 검수요청, 50 재확인요청, 60 검수완료
   ------------------------------------------------------------- */
IF OBJECT_ID(N'dbo.TB_REQUEST', N'U') IS NULL
CREATE TABLE dbo.TB_REQUEST (
    REQUEST_NO           INT IDENTITY(1,1) NOT NULL,
    REQUEST_DT           DATE              NOT NULL,
    COMPANY_ID           INT               NOT NULL,   -- 요청자 회사
    USER_ID              VARCHAR(50)       NOT NULL,   -- 요청자
    USER_NM              NVARCHAR(50)      NOT NULL,   -- 요청자명 (등록 시점 스냅샷)
    TITLE                NVARCHAR(200)     NOT NULL,
    CONTENT              NVARCHAR(MAX)     NULL,
    STATUS_CD            VARCHAR(10)       NOT NULL CONSTRAINT DF_TB_REQUEST_STATUS DEFAULT ('10'),
    ASSIGNEE_COMPANY_ID  INT               NULL,       -- 담당자 (관리사 사용자)
    ASSIGNEE_USER_ID     VARCHAR(50)       NULL,
    DEL_YN               CHAR(1)           NOT NULL CONSTRAINT DF_TB_REQUEST_DEL DEFAULT ('N'),
    CREATED_AT           DATETIME2(0)      NOT NULL CONSTRAINT DF_TB_REQUEST_CREATED DEFAULT (SYSDATETIME()),
    UPDATED_AT           DATETIME2(0)      NULL,
    UPDATED_BY           VARCHAR(50)       NULL,
    CONSTRAINT PK_TB_REQUEST PRIMARY KEY (REQUEST_NO)
);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_TB_REQUEST_COMPANY')
    CREATE INDEX IX_TB_REQUEST_COMPANY ON dbo.TB_REQUEST (COMPANY_ID, REQUEST_DT) INCLUDE (STATUS_CD, DEL_YN);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_TB_REQUEST_DT')
    CREATE INDEX IX_TB_REQUEST_DT ON dbo.TB_REQUEST (REQUEST_DT) INCLUDE (STATUS_CD, DEL_YN, COMPANY_ID);
GO

/* 확인요청 진행 이력 */
IF OBJECT_ID(N'dbo.TB_REQUEST_HIST', N'U') IS NULL
CREATE TABLE dbo.TB_REQUEST_HIST (
    HIST_NO      INT IDENTITY(1,1) NOT NULL,
    REQUEST_NO   INT               NOT NULL,
    STATUS_CD    VARCHAR(10)       NOT NULL,
    COMPANY_ID   INT               NOT NULL,
    USER_ID      VARCHAR(50)       NOT NULL,
    USER_NM      NVARCHAR(50)      NOT NULL,
    CREATED_AT   DATETIME2(0)      NOT NULL CONSTRAINT DF_TB_REQUEST_HIST_CREATED DEFAULT (SYSDATETIME()),
    CONSTRAINT PK_TB_REQUEST_HIST PRIMARY KEY (HIST_NO)
);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_TB_REQUEST_HIST_REQ')
    CREATE INDEX IX_TB_REQUEST_HIST_REQ ON dbo.TB_REQUEST_HIST (REQUEST_NO);
GO

/* 확인요청 - 관리사 확인자 */
IF OBJECT_ID(N'dbo.TB_REQUEST_CONFIRM', N'U') IS NULL
CREATE TABLE dbo.TB_REQUEST_CONFIRM (
    REQUEST_NO    INT            NOT NULL,
    COMPANY_ID    INT            NOT NULL,
    USER_ID       VARCHAR(50)    NOT NULL,
    USER_NM       NVARCHAR(50)   NOT NULL,
    CONFIRMED_AT  DATETIME2(0)   NOT NULL CONSTRAINT DF_TB_REQUEST_CONFIRM_AT DEFAULT (SYSDATETIME()),
    CONSTRAINT PK_TB_REQUEST_CONFIRM PRIMARY KEY (REQUEST_NO, COMPANY_ID, USER_ID)
);
GO

/* 최근 조회 문서 (사용자별 최대 20건) */
IF OBJECT_ID(N'dbo.TB_RECENT_DOC', N'U') IS NULL
CREATE TABLE dbo.TB_RECENT_DOC (
    COMPANY_ID  INT           NOT NULL,
    USER_ID     VARCHAR(50)   NOT NULL,
    REQUEST_NO  INT           NOT NULL,
    VIEWED_AT   DATETIME2(3)  NOT NULL,
    CONSTRAINT PK_TB_RECENT_DOC PRIMARY KEY (COMPANY_ID, USER_ID, REQUEST_NO)
);
GO

/* -------------------------------------------------------------
   일반문의
   ------------------------------------------------------------- */
IF OBJECT_ID(N'dbo.TB_INQUIRY', N'U') IS NULL
CREATE TABLE dbo.TB_INQUIRY (
    INQUIRY_NO   INT IDENTITY(1,1) NOT NULL,
    INQUIRY_DT   DATE              NOT NULL,
    COMPANY_ID   INT               NOT NULL,
    USER_ID      VARCHAR(50)       NOT NULL,
    USER_NM      NVARCHAR(50)      NOT NULL,
    TITLE        NVARCHAR(200)     NOT NULL,
    CONTENT      NVARCHAR(MAX)     NULL,
    SECRET_YN    CHAR(1)           NOT NULL CONSTRAINT DF_TB_INQUIRY_SECRET DEFAULT ('N'),
    DEL_YN       CHAR(1)           NOT NULL CONSTRAINT DF_TB_INQUIRY_DEL DEFAULT ('N'),
    CREATED_AT   DATETIME2(0)      NOT NULL CONSTRAINT DF_TB_INQUIRY_CREATED DEFAULT (SYSDATETIME()),
    UPDATED_AT   DATETIME2(0)      NULL,
    CONSTRAINT PK_TB_INQUIRY PRIMARY KEY (INQUIRY_NO)
);
GO

/* -------------------------------------------------------------
   댓글 (BOARD_TYPE  R: 확인요청, I: 일반문의)
   ------------------------------------------------------------- */
IF OBJECT_ID(N'dbo.TB_COMMENT', N'U') IS NULL
CREATE TABLE dbo.TB_COMMENT (
    COMMENT_NO   INT IDENTITY(1,1) NOT NULL,
    BOARD_TYPE   CHAR(1)           NOT NULL,
    REF_NO       INT               NOT NULL,
    COMPANY_ID   INT               NOT NULL,
    USER_ID      VARCHAR(50)       NOT NULL,
    USER_NM      NVARCHAR(50)      NOT NULL,
    CONTENT      NVARCHAR(2000)    NOT NULL,
    DEL_YN       CHAR(1)           NOT NULL CONSTRAINT DF_TB_COMMENT_DEL DEFAULT ('N'),
    CREATED_AT   DATETIME2(0)      NOT NULL CONSTRAINT DF_TB_COMMENT_CREATED DEFAULT (SYSDATETIME()),
    CONSTRAINT PK_TB_COMMENT PRIMARY KEY (COMMENT_NO),
    CONSTRAINT CK_TB_COMMENT_BOARD CHECK (BOARD_TYPE IN ('R', 'I'))
);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_TB_COMMENT_REF')
    CREATE INDEX IX_TB_COMMENT_REF ON dbo.TB_COMMENT (BOARD_TYPE, REF_NO);
GO
/* 댓글 첨부 이미지 : 업로드 경로(/uploads/yyyyMM/파일명) 를 '|' 로 연결, 최대 10개 */
IF COL_LENGTH(N'dbo.TB_COMMENT', N'IMAGES') IS NULL
    ALTER TABLE dbo.TB_COMMENT ADD IMAGES NVARCHAR(2000) NULL;
GO
