/* =============================================================
   Service Desk - 01. 데이터베이스 생성
   실행: sqlcmd -S localhost -E -f 65001 -i 01_CreateDatabase.sql
   ============================================================= */
USE master;
GO

IF DB_ID(N'ServiceDesk') IS NULL
BEGIN
    CREATE DATABASE ServiceDesk COLLATE Korean_Wansung_CI_AS;
END
GO

ALTER DATABASE ServiceDesk SET READ_COMMITTED_SNAPSHOT ON WITH ROLLBACK IMMEDIATE;
GO
