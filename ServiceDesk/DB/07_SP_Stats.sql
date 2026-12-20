/* =============================================================
   Service Desk - 07. 관리자 > 통계 SP
   ============================================================= */
USE ServiceDesk;
GO

/* 진행상태별 건수 (도넛 차트) */
CREATE OR ALTER PROCEDURE dbo.usp_Stats_RequestByStatus
    @FROM_DT DATE,
    @TO_DT   DATE
AS
BEGIN
    SET NOCOUNT ON;
    SELECT s.CD AS STATUS_CD, s.CD_NM AS STATUS_NM, COUNT(r.REQUEST_NO) AS CNT
      FROM dbo.TB_CODE s
      LEFT JOIN dbo.TB_REQUEST r
             ON r.STATUS_CD = s.CD AND r.DEL_YN = 'N'
            AND r.REQUEST_DT BETWEEN @FROM_DT AND @TO_DT
     WHERE s.GRP_CD = 'REQ_STATUS'
     GROUP BY s.CD, s.CD_NM, s.SORT_NO
     ORDER BY s.SORT_NO;
END
GO

/* 회사별 진행상태 집계 (하단 리스트 Row Data) */
CREATE OR ALTER PROCEDURE dbo.usp_Stats_RequestByCompany
    @FROM_DT DATE,
    @TO_DT   DATE
AS
BEGIN
    SET NOCOUNT ON;
    SELECT r.COMPANY_ID,
           ISNULL(c.COMPANY_NM, N'(삭제된 회사)') AS COMPANY_NM,
           SUM(CASE WHEN r.STATUS_CD = '10' THEN 1 ELSE 0 END) AS S10,
           SUM(CASE WHEN r.STATUS_CD = '20' THEN 1 ELSE 0 END) AS S20,
           SUM(CASE WHEN r.STATUS_CD = '30' THEN 1 ELSE 0 END) AS S30,
           SUM(CASE WHEN r.STATUS_CD = '40' THEN 1 ELSE 0 END) AS S40,
           SUM(CASE WHEN r.STATUS_CD = '50' THEN 1 ELSE 0 END) AS S50,
           SUM(CASE WHEN r.STATUS_CD = '60' THEN 1 ELSE 0 END) AS S60,
           COUNT(*) AS TOTAL
      FROM dbo.TB_REQUEST r
      LEFT JOIN dbo.TB_COMPANY c ON c.COMPANY_ID = r.COMPANY_ID
     WHERE r.DEL_YN = 'N' AND r.REQUEST_DT BETWEEN @FROM_DT AND @TO_DT
     GROUP BY r.COMPANY_ID, c.COMPANY_NM
     ORDER BY TOTAL DESC, COMPANY_NM;
END
GO

/* 일정관리 (달력) - 확인요청 일정 표시용 (현재는 달력만 사용, 확장 대비) */
CREATE OR ALTER PROCEDURE dbo.usp_Schedule_List
    @FROM_DT DATE,
    @TO_DT   DATE
AS
BEGIN
    SET NOCOUNT ON;
    SELECT r.REQUEST_NO, r.REQUEST_DT, r.TITLE, r.STATUS_CD
      FROM dbo.TB_REQUEST r
     WHERE r.DEL_YN = 'N' AND r.REQUEST_DT BETWEEN @FROM_DT AND @TO_DT
     ORDER BY r.REQUEST_DT, r.REQUEST_NO;
END
GO
