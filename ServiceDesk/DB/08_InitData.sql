/* =============================================================
   Service Desk - 08. 기초 데이터
   기본 관리자 계정은 애플리케이션 최초 실행 시 자동 생성됩니다.
   (appsettings.json > Bootstrap 항목, 비밀번호 해시는 앱에서 생성)
   ============================================================= */
USE ServiceDesk;
GO

MERGE dbo.TB_CODE AS T
USING (VALUES
    ('REQ_STATUS',   '10', N'접수',       10),
    ('REQ_STATUS',   '20', N'검토중',     20),
    ('REQ_STATUS',   '30', N'확인요청',   30),
    ('REQ_STATUS',   '40', N'검수요청',   40),
    ('REQ_STATUS',   '50', N'재확인요청', 50),
    ('REQ_STATUS',   '60', N'검수완료',   60),
    ('COMPANY_TYPE', 'M',  N'관리사',     10),
    ('COMPANY_TYPE', 'C',  N'고객사',     20),
    ('USER_ROLE',    'A',  N'관리자',     10),
    ('USER_ROLE',    'U',  N'사용자',     20)
) AS S (GRP_CD, CD, CD_NM, SORT_NO)
   ON T.GRP_CD = S.GRP_CD AND T.CD = S.CD
WHEN MATCHED THEN UPDATE SET CD_NM = S.CD_NM, SORT_NO = S.SORT_NO
WHEN NOT MATCHED THEN INSERT (GRP_CD, CD, CD_NM, SORT_NO) VALUES (S.GRP_CD, S.CD, S.CD_NM, S.SORT_NO);
GO
