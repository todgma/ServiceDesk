# CODEME Service Desk

고객 확인요청 · 일반문의 · 일정/통계 관리 웹 애플리케이션

## 기술 구성

| 구분 | 내용 |
|---|---|
| 웹 | ASP.NET Core MVC (**.NET 8**, Visual Studio 2022 17.8 이상), Razor 서버 렌더링 + 부분 화면(Partial) 비동기 갱신, 반응형 |
| 개발도구 | Visual Studio 2022 — `ServiceDesk.sln` 열기. `global.json` 으로 .NET 8 SDK 고정 (PC에 .NET 10 SDK가 있어도 8 사용) |
| DB | SQL Server (로컬 `ServiceDesk` DB) |
| 데이터 접근 | **저장 프로시저(SP)만 호출** — `Infrastructure/Db.cs` (Dapper + `CommandType.StoredProcedure`). 앱 코드에 SQL 문 없음 |
| 인증 | 쿠키 인증, 비밀번호 PBKDF2-SHA256(사용자별 Salt, 210,000회) 단방향 암호화 |
| 보안 | 모든 POST CSRF 검증, 에디터 HTML 서버측 XSS 정제(HtmlSanitizer), 이미지 업로드 시그니처 검사, 권한은 SP에서 최종 검증 |
| UI | 자체 디자인 시스템(`wwwroot/css/site.css`, CODEME 오렌지 CI), 리본 에디터·도넛 차트·달력 모두 외부 라이브러리 없이 구현 (폰트/아이콘만 CDN) |

## 폴더 구조

```
ServiceDesk/
├─ DB/                     ← 테이블 / SP 생성 스크립트 (프로젝트에 포함, 배포 제외)
│  ├─ 01_CreateDatabase.sql
│  ├─ 02_Tables.sql
│  ├─ 03_SP_Common_Auth.sql
│  ├─ 04_SP_Admin.sql
│  ├─ 05_SP_Request.sql
│  ├─ 06_SP_Inquiry_Comment.sql
│  ├─ 07_SP_Stats.sql
│  ├─ 08_InitData.sql
│  └─ Install.ps1          ← 위 스크립트 일괄 실행
├─ Controllers/            ← Account, Request(확인요청), Inquiry(일반문의), Comment, Admin, File
├─ Infrastructure/         ← Db(SP 호출), PasswordHasher, ContentSanitizer, CurrentUser
├─ Models/
├─ Views/
└─ wwwroot/ (css, js, images, uploads)
```

## 실행

```powershell
# 1) DB 설치 (Windows 인증, localhost)
.\ServiceDesk\DB\Install.ps1

# 2) 로컬 설정 파일 만들기 (DB 연결 문자열, 최초 관리자 비밀번호) - git 에 올라가지 않음
Copy-Item .\ServiceDesk\appsettings.Local.example.json .\ServiceDesk\appsettings.Local.json
#    → appsettings.Local.json 을 열어 값 입력

# 3) 실행 (또는 Visual Studio 2022 에서 ServiceDesk.sln 열고 F5)
dotnet run --project .\ServiceDesk\ServiceDesk.csproj --launch-profile http
```

### 설정 파일

| 파일 | git | 내용 |
|---|---|---|
| `appsettings.json` | 포함 | 공통 설정 (업로드 용량, 로그, 최초 관리자 ID/이름) |
| `appsettings.Local.json` | **제외** | DB 연결 문자열 `ConnectionStrings:ServiceDesk`, 최초 관리자 비밀번호 `Bootstrap:AdminPassword` |
| `appsettings.Local.example.json` | 포함 | 위 파일의 예시 (복사해서 사용) |

최초 실행 시 사용자가 한 명도 없고 `Bootstrap:AdminPassword` 가 설정되어 있으면 관리사 회사와 관리자 계정(`admin`)이 생성됩니다.
**운영 배포 전 비밀번호를 반드시 변경**하세요 (우측 상단 메뉴 > 비밀번호 변경).
운영 환경에서는 전용 SQL 로그인(SP 실행 권한만 부여)을 권장합니다. 환경 변수 `ConnectionStrings__ServiceDesk` 로도 지정할 수 있습니다.

### 이미지 파일 관리

- 확인요청·일반문의 본문과 댓글에 붙여넣은 이미지는 `ServiceDesk/wwwroot/uploads/yyyyMM/` 에 파일로 저장되고, DB 에는 경로만 저장됩니다 (git 제외).
- **백업** : DB 백업과 함께 `uploads` 폴더도 반드시 백업하세요. 둘 중 하나만 복원하면 이미지가 깨집니다.
- **서버 이전 / 다중 서버** : `uploads` 폴더를 함께 옮기거나 공유 폴더(NAS)로 지정하세요.
- **용량** : 1개 최대 10MB (`Upload:MaxImageBytes`). 월별 폴더로 나뉘어 있어 용량 확인·보관 정책 적용이 쉽습니다.
- 업로드 후 글을 저장하지 않거나 글·댓글을 삭제(논리 삭제)해도 파일은 남습니다. 필요 시 주기적으로 정리하세요.

## 권한 규칙 요약

| 항목 | 규칙 |
|---|---|
| 관리자 메뉴 | 관리사 소속 + 구분 '관리자' (회사 관리·일정관리·통계 포함 전체) |
| 사용자관리 (고객사) | 고객사 소속 + 구분 '관리자' → 상단 [사용자관리] 메뉴, 본인 회사 사용자만 조회·등록·수정·삭제 (SP `fn_UserAdminScope` 로 DB 기준 검증) |
| 본인 계정 | 본인 삭제 불가, 본인 구분(관리자→사용자) 변경 불가 |
| 저장 단축키 | 확인요청·일반문의 상세에서 Ctrl+S (⌘+S) = [저장]/[등록] |
| 확인요청 조회 | 관리사: 전체 / 고객사: 자기 회사 요청 |
| 확인요청 수정 | 진행상태 '접수' + 등록자 본인 (상태 변경 후 모두 수정 불가) |
| 상태 변경 | 관리사: 검토중·확인요청·검수요청 / 고객사: '검수요청'일 때 검수완료·재확인요청 |
| 삭제 | 관리사 사용자만 (논리 삭제) |
| 확인 영역 | 관리사 사용자가 상세 열람 시 확인자로 자동 기록 |
| 댓글 | 확인요청: 등록자와 같은 회사 + 관리사 / 일반문의: 글 조회 가능자 |
| 비밀글 | 작성자 + 관리사만 조회 (목록에는 '비밀글입니다.'로 표시) |
| 최근 조회 문서 | 사용자별 최대 20건, 중복 없이 최근 열람 순 |

## 키 설계

- 회사: `COMPANY_ID` (IDENTITY 인덱스)
- 사용자: `COMPANY_ID + USER_ID` (PK). 로그인 ID로 쓰이므로 `USER_ID`는 전체에서 유일(Unique 인덱스)
