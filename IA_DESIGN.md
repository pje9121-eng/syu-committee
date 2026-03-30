# IA 설계: Information Architecture & Page Structure

**프로젝트**: 행정위원회 안건관리 시스템  
**작성일**: 2026-01-23  
**버전**: 1.0

---

## 🗺️ 산출물 C: IA 설계

### 1. 전체 레이아웃 구조

#### 1.1 공통 레이아웃 원칙
- **모든 페이지**: 왼쪽 사이드바 레이아웃 사용
- **서비스명**: "행정위원회 안건관리"
- **상단바**: 사용자명/역할, 알림, 로그아웃
- **사이드바**: 역할별 메뉴 동적 표시

#### 1.2 레이아웃 컴포넌트
```
app/
├── layout.tsx              # 루트 레이아웃 (헤더 + 전역 설정)
├── (authenticated)/        # 인증 필요 그룹
│   ├── layout.tsx          # 사이드바 레이아웃
│   ├── dashboard/
│   ├── meetings/
│   ├── agendas/
│   ├── mypage/
│   └── admin/              # 관리자 전용
│       └── layout.tsx      # 관리자 사이드바
└── auth/                   # 인증 불필요 (로그인 등)
    └── login/
```

---

### 2. 사이드바 메뉴 구조

#### 2.1 USER 메뉴
```
┌─ 행정위원회 안건관리 ────────┐
│ ● 대시보드               /dashboard
│ ● 회의 일정               /meetings
│ ● 안건 작성               /agendas/new
│ ● 마이페이지             /mypage
│ ● 가이드                 /guidelines
│ ─────────────────────────
│ 👤 홍길동 (안건 작성자)
│ 🔔 알림 (3)
│ 🚪 로그아웃
└───────────────────────────┘
```

#### 2.2 COMMITTEE_MEMBER 메뉴
```
┌─ 행정위원회 안건관리 ────────┐
│ ● 대시보드               /dashboard
│ ● 회의 일정               /meetings
│ ● 회의록                 /minutes
│ ● 마이페이지             /mypage
│ ● 가이드                 /guidelines
│ ─────────────────────────
│ 👤 김위원 (위원회 위원)
│ 🔔 알림 (5)
│ 🚪 로그아웃
└───────────────────────────┘
```

#### 2.3 ADMIN 메뉴
```
┌─ 행정위원회 안건관리 ────────┐
│ ● 대시보드               /dashboard
│ ● 회의 관리               /meetings
│ ● 안건 검토               /agendas
│ ● 회의록                 /minutes
│ ● 가이드                 /guidelines
│ ────────────── 관리자 ───────
│ ⚙️ 회의 생성              /admin/meetings/new
│ ⚙️ 안건 템플릿            /admin/templates
│ ⚙️ 위원 관리              /admin/members
│ ⚙️ 부서 관리              /admin/departments
│ ⚙️ 위원회 관리            /admin/committees
│ ⚙️ 가이드 편집            /admin/guidelines
│ ─────────────────────────
│ 👤 관리자 (ADMIN)
│ 🔔 알림 (12)
│ 🚪 로그아웃
└───────────────────────────┘
```

---

### 3. 페이지 구성 상세

#### 3.1 인증 관련

##### `/auth/login` - 로그인
**접근**: 모두  
**레이아웃**: 중앙 정렬 (사이드바 없음)  
**권한**: 없음

**구성**:
- 이메일 / 비밀번호 입력
- 로그인 버튼
- ~~회원가입 링크~~ (제거)
- 메인으로 돌아가기

---

#### 3.2 공통 페이지

##### `/dashboard` - 대시보드
**접근**: 모든 로그인 사용자  
**권한**: `MEETING_VIEW_ASSIGNED`

**USER 뷰**:
- **중앙**: 예정된 회의 목록 (내가 안건 제출할 회의)
  - 회의명 / 일시 / 상태 / D-day / 안건 제출 마감
  - "안건 작성 바로가기" 버튼
- **우측**: 내 안건 상태 요약
  - 임시저장: N건
  - 제출됨: N건
  - 수정요청: N건
  - 승인됨: N건

**COMMITTEE_MEMBER 뷰**:
- **중앙**: 예정된 회의 목록 (내가 참석하는 회의)
  - 회의명 / 일시 / 장소 / 참석 응답 상태
  - "통합 회의록 보기" / "참석 응답" 버튼
  - "내 부서 안건 존재" 배지
- **우측**: 완료된 회의 + 회의록 PDF (최근 5건)

**ADMIN 뷰**:
- **통계 카드**:
  - 전체 회의 수
  - 검토 대기 안건 수
  - 진행 예정 회의 수
  - 등록 사용자 수
- **최근 활동**:
  - 제출된 안건 (승인/반려 필요)
  - 생성된 회의
- **빠른 링크**:
  - 회의 생성
  - 안건 검토
  - 위원 관리

---

##### `/meetings` - 회의 일정
**접근**: 모든 로그인 사용자  
**권한**: `MEETING_VIEW_ASSIGNED` (본인 관련 회의만)

**탭**:
- 예정 / 진행 중 / 완료

**회의 카드** (예정):
- 회의명 / 위원회명
- 일시 / 장소 / Zoom 링크
- 안건 제출 마감 (USER에게만)
- 참석자 목록 미리보기
- 액션 버튼:
  - **USER**: "안건 작성" (마감 전)
  - **COMMITTEE_MEMBER**: "참석 응답" / "통합 회의록 보기"
  - **ADMIN**: "회의 수정" / "안건 검토"

**회의 카드** (진행 중):
- 회의 정보
- **액션**: "회의실 입장" 버튼 (COMMITTEE_MEMBER, ADMIN)

**회의 카드** (완료):
- 회의 정보
- 회의록 PDF 다운로드
- 투표 결과 요약

---

##### `/meetings/:id` - 회의 상세
**접근**: 해당 회의 참석자 또는 ADMIN  
**권한**: `MEETING_VIEW_ASSIGNED` + Meeting Scope

**구성**:
- 회의 기본 정보
- 참석자 목록 (역할: 의장/위원/참관)
- 안건 목록
  - 안건명 / 제출 부서 / 상태
  - 클릭 시 안건 상세 모달
- 일정 조정 (COMMITTEE_MEMBER):
  - 참석 가능 / 불가 응답
  - 코멘트

---

##### `/meeting-room/:id` - 회의실 (회의 진행)
**접근**: 회의 참석자 (COMMITTEE_MEMBER, ADMIN)  
**권한**: `SESSION_JOIN` + Meeting Scope

**레이아웃**:
```
┌────────────────────────────────────────┐
│ 회의: 제123차 행정위원회 정기회의         │
│ [< 이전 안건]  [다음 안건 >]  [회의 종료]│
├────────────┬───────────────────────────┤
│ 참석자 (15) │ 안건 1: 2026년 예산안 심의  │
│            │                           │
│ ● 김의장    │ [안건 본문 및 표 표시]      │
│ ● 홍위원    │                           │
│ ● 이위원    │ [첨부파일: budget.pdf]    │
│ ○ 박위원    │                           │
│   (미출석)   │                           │
│            ├───────────────────────────┤
│ [출석 체크] │ 투표: 찬성 12 / 반대 1 / 기권 2│
│            │ [찬성] [반대] [기권]        │
│            ├───────────────────────────┤
│            │ 채팅                       │
│            │ 김위원: 예산안에 동의합니다  │
│            │ 홍위원: 질문 있습니다       │
│            │ [메시지 입력...]           │
└────────────┴───────────────────────────┘
```

**기능**:
- 안건 순서 제어 (ADMIN)
- 안건별 찬반 투표
- 실시간 채팅
- 출석 체크 / 전자서명
- 마지막 안건 종료 후 → 전자서명 페이지

**1차 MVP**:
- WebSocket은 2차
- 투표/채팅 UI는 구현하되 로컬 상태로 동작
- Zoom은 링크만 제공

---

#### 3.3 USER 전용 페이지

##### `/agendas/new?meetingId=123` - 안건 작성
**접근**: USER, ADMIN  
**권한**: `AGENDA_CREATE`

**구성**:
1. 회의 선택 (드롭다운)
   - 안건 제출 마감 전 회의만 표시
2. 안건 정보
   - 제목
   - 제출 부서 (자동)
   - 요약
3. 본문 작성
   - 표 편집기
     - 행/열 추가·삭제
     - 셀 텍스트 입력
     - 병합은 2차
   - 텍스트 블록 추가
   - AI 도움 버튼 (1차 Stub)
4. 참여자 (회의 참석자 자동 설정)
5. 증빙파일 업로드
   - 최대 20MB
   - pdf/docx/xlsx/png/jpg
6. 오탈자 검증 (1차 Stub)
7. 버튼
   - 임시저장
   - 제출
   - 취소

**표 편집기 1차 MVP 범위**:
- 행/열 추가·삭제
- 셀 텍스트 입력
- 간단한 텍스트 정렬
- 병합/복잡 서식은 2차

---

##### `/agendas/:id/edit` - 안건 수정
**접근**: 작성자 (USER) 또는 ADMIN  
**권한**: `AGENDA_EDIT_OWN` (본인만) / `AGENDA_EDIT_ALL` (ADMIN)

**구성**:
- 안건 작성과 동일
- 제출 후에는 수정 불가 (관리자 수정요청 시만 가능)
- 관리자 피드백 표시 (있을 경우)

---

##### `/mypage` - 마이페이지
**접근**: 모든 로그인 사용자

**USER 뷰**:
- **내가 제출한 안건 목록**
  - 회의명 / 안건명 / 상태 / 제출일
  - 상태: `임시저장`, `제출`, `수정요청`, `승인`, `반려`
  - 클릭 시 안건 상세
- **관리자 코멘트**
  - 수정요청/반려 사유

**COMMITTEE_MEMBER 뷰**:
- **참석한 회의 목록**
- **내가 검토한 안건 목록**
  - 내 부서 안건 + 검토 의견

**ADMIN 뷰**:
- 프로필 정보
- 최근 활동 내역

---

#### 3.4 COMMITTEE_MEMBER 전용 페이지

##### `/minutes` - 회의록 목록
**접근**: COMMITTEE_MEMBER, ADMIN  
**권한**: `MINUTES_VIEW_MEETING` (참석 회의만) / `MINUTES_VIEW_ALL` (ADMIN)

**구성**:
- 회의 목록 (참석한 회의만)
- 각 회의:
  - 회의명 / 일시 / 위원회
  - **통합 회의록** (PDF) 다운로드
  - **최종 회의록** (PDF) 다운로드 (회의 종료 후)
- 검색 / 필터

---

##### `/minutes/:id` - 회의록 상세 (통합 회의록 미리보기)
**접근**: 해당 회의 참석자 또는 ADMIN  
**권한**: `MINUTES_VIEW_MEETING` + Meeting Scope

**구성**:
- 회의 정보
- 안건 목록 (전체)
- 각 안건 본문 미리보기
- PDF 다운로드 버튼
- PDF 뷰어 (react-pdf)

---

#### 3.5 ADMIN 전용 페이지

##### `/admin/meetings` - 회의 관리
**접근**: ADMIN  
**권한**: `MEETING_VIEW_ALL`, `MEETING_CREATE`, `MEETING_EDIT`

**구성**:
- 회의 목록 (전체)
- 검색 / 필터
- "새 회의 생성" 버튼
- 각 회의:
  - 회의명 / 일시 / 상태
  - 제출된 안건 수 / 승인 대기 수
  - [수정] [삭제] [안건 검토] 버튼

---

##### `/admin/meetings/new` - 회의 생성
**접근**: ADMIN  
**권한**: `MEETING_CREATE`

**구성**:
1. 회의 정보
   - 회의명
   - 위원회 선택
   - 일시 / 장소
   - Zoom 링크
2. 안건 제출 마감일시
3. 참석자 지정
   - 사용자 검색
   - 역할: 의장 / 위원 / 참관
4. 안건 템플릿 선택 (선택사항)
5. [생성] [취소]

---

##### `/admin/meetings/:id/edit` - 회의 수정
**접근**: ADMIN  
**권한**: `MEETING_EDIT`

**구성**:
- 회의 생성과 동일
- 참석자 추가/제거

---

##### `/admin/agendas` - 안건 검토
**접근**: ADMIN  
**권한**: `AGENDA_VIEW_MEETING`, `AGENDA_APPROVE`, `AGENDA_REJECT`

**구성**:
- 회의별 탭
- 안건 목록
  - 안건명 / 제출 부서 / 제출일 / 상태
  - 상태: `제출`, `승인`, `반려`, `수정요청`
- 각 안건 클릭 → 사이드 패널
  - 안건 본문
  - 첨부파일
  - 오탈자 검증 결과 (Stub)
  - **승인** / **수정요청** / **반려** 버튼
  - 코멘트 입력

---

##### `/admin/templates` - 안건 템플릿 관리
**접근**: ADMIN  
**권한**: `TEMPLATE_MANAGE`

**구성**:
- 템플릿 목록
- **새 템플릿 추가**
  - 템플릿명
  - 설명
  - 캡쳐본 업로드 (미리보기용)
  - JSON 스키마 (표 구조)
    ```json
    {
      "blocks": [
        {
          "type": "table",
          "caption": "예산안",
          "columns": 3,
          "rows": [
            [{ "text": "항목", "isHeader": true }, ...]
          ]
        }
      ]
    }
    ```
- [저장] [취소]

---

##### `/admin/members` - 위원 관리
**접근**: ADMIN  
**권한**: `USER_VIEW_ALL`, `USER_CREATE`, `USER_EDIT`

**구성**:
- **연도별 위원 관리**
  - 2026년 위원회
  - 2025년 위원회
- 위원 목록
  - 이름 / 이메일 / 역할 / 부서
  - [수정] [삭제]
- **새 위원 추가** 버튼
  - 이름
  - 이메일
  - 비밀번호
  - 역할: USER / COMMITTEE_MEMBER / ADMIN
  - 부서 선택
  - [생성]

---

##### `/admin/departments` - 부서 관리
**접근**: ADMIN  
**권한**: `DEPT_MANAGE`

**구성**:
- 부서 목록
  - 부서명 / 이메일 별칭 / 활성 상태
  - [수정] [삭제]
- **새 부서 추가**

---

##### `/admin/committees` - 위원회 관리
**접근**: ADMIN  
**권한**: `COMMITTEE_MANAGE`

**구성**:
- 위원회 목록
  - 위원회명 / 설명 / 활성 상태
  - [수정] [삭제]
- **새 위원회 추가**

---

##### `/admin/guidelines` - 가이드 편집
**접근**: ADMIN  
**권한**: `GUIDELINE_MANAGE`

**구성**:
- 가이드 목록
  - 제목 / 마지막 수정일
  - [수정] [삭제]
- 가이드 에디터
  - Markdown 지원
  - 미리보기

---

#### 3.6 공통 페이지

##### `/guidelines` - 작성 가이드
**접근**: 모든 로그인 사용자  
**권한**: `GUIDELINE_VIEW`

**구성**:
- 가이드 목록 (사이드바)
- 가이드 본문 (Markdown)
- 검색

---

##### `/search` - 통합 검색
**접근**: 모든 로그인 사용자

**구성**:
- 검색창
- 필터: 회의 / 안건 / 회의록
- 검색 결과
  - 하이라이트
  - 관련도 순

---

### 4. 라우트 접근 정책표

| 라우트 | USER | MEMBER | ADMIN | 권한 | Scope |
|--------|------|--------|-------|------|-------|
| `/auth/login` | ✅ | ✅ | ✅ | - | - |
| `/dashboard` | ✅ | ✅ | ✅ | `MEETING_VIEW_ASSIGNED` | - |
| `/meetings` | ✅ | ✅ | ✅ | `MEETING_VIEW_ASSIGNED` | - |
| `/meetings/:id` | ✅ | ✅ | ✅ | `MEETING_VIEW_ASSIGNED` | Meeting |
| `/meeting-room/:id` | ❌ | ✅ | ✅ | `SESSION_JOIN` | Meeting |
| `/agendas/new` | ✅ | ❌ | ✅ | `AGENDA_CREATE` | - |
| `/agendas/:id/edit` | ✅* | ❌ | ✅ | `AGENDA_EDIT_OWN` | Owner |
| `/mypage` | ✅ | ✅ | ✅ | - | - |
| `/minutes` | ❌ | ✅ | ✅ | `MINUTES_VIEW_MEETING` | - |
| `/minutes/:id` | ❌ | ✅ | ✅ | `MINUTES_VIEW_MEETING` | Meeting |
| `/guidelines` | ✅ | ✅ | ✅ | `GUIDELINE_VIEW` | - |
| `/search` | ✅ | ✅ | ✅ | - | - |
| `/admin/meetings` | ❌ | ❌ | ✅ | `MEETING_VIEW_ALL` | - |
| `/admin/meetings/new` | ❌ | ❌ | ✅ | `MEETING_CREATE` | - |
| `/admin/meetings/:id/edit` | ❌ | ❌ | ✅ | `MEETING_EDIT` | - |
| `/admin/agendas` | ❌ | ❌ | ✅ | `AGENDA_VIEW_MEETING` | - |
| `/admin/templates` | ❌ | ❌ | ✅ | `TEMPLATE_MANAGE` | - |
| `/admin/members` | ❌ | ❌ | ✅ | `USER_VIEW_ALL` | - |
| `/admin/departments` | ❌ | ❌ | ✅ | `DEPT_MANAGE` | - |
| `/admin/committees` | ❌ | ❌ | ✅ | `COMMITTEE_MANAGE` | - |
| `/admin/guidelines` | ❌ | ❌ | ✅ | `GUIDELINE_MANAGE` | - |

**참고**:
- ✅*: 조건부 (본인이 작성한 안건만)
- Scope: 추가 스코프 체크 필요
  - `Meeting`: 해당 회의 참석자 확인
  - `Owner`: 소유권 확인

---

### 5. API 엔드포인트 (Backend)

#### 5.1 인증
```
POST /api/auth/login          # 로그인
GET  /api/auth/me             # 현재 사용자 정보
POST /api/auth/logout         # 로그아웃 (토큰 무효화)
```

#### 5.2 회의
```
GET    /api/meetings                    # 회의 목록 (본인 관련)
GET    /api/meetings/:id                # 회의 상세
POST   /api/meetings                    # 회의 생성 [ADMIN]
PUT    /api/meetings/:id                # 회의 수정 [ADMIN]
DELETE /api/meetings/:id                # 회의 삭제 [ADMIN]
POST   /api/meetings/:id/close          # 안건 제출 마감 [ADMIN]
GET    /api/meetings/:id/participants   # 참석자 목록
POST   /api/meetings/:id/respond        # 참석 응답 [MEMBER]
```

#### 5.3 안건
```
GET    /api/agendas                  # 안건 목록 (본인 것만)
GET    /api/agendas/:id              # 안건 상세
POST   /api/agendas                  # 안건 생성 [USER, ADMIN]
PUT    /api/agendas/:id              # 안건 수정 [USER-본인, ADMIN]
DELETE /api/agendas/:id              # 안건 삭제 [USER-본인, ADMIN]
POST   /api/agendas/:id/submit       # 안건 제출 [USER, ADMIN]
POST   /api/agendas/:id/approve      # 안건 승인 [ADMIN]
POST   /api/agendas/:id/reject       # 안건 반려 [ADMIN]
POST   /api/agendas/:id/request-changes # 수정요청 [ADMIN]
GET    /api/meetings/:id/agendas     # 특정 회의 안건 전체 [ADMIN, MEMBER-참석자]
POST   /api/agendas/:id/files        # 파일 업로드 [USER, ADMIN]
```

#### 5.4 회의록
```
GET    /api/minutes/:meetingId       # 회의록 조회 [MEMBER-참석자, ADMIN]
POST   /api/minutes/:meetingId/generate # 회의록 생성 [ADMIN]
GET    /api/minutes/:meetingId/pdf  # PDF 다운로드 [MEMBER-참석자, ADMIN]
```

#### 5.5 회의 진행
```
GET    /api/meetings/:id/session     # 회의 진행 상태 [MEMBER-참석자, ADMIN]
POST   /api/meetings/:id/session/start # 회의 시작 [ADMIN]
POST   /api/meetings/:id/session/end   # 회의 종료 [ADMIN]
POST   /api/agendas/:id/vote        # 투표 [MEMBER-참석자, ADMIN]
GET    /api/agendas/:id/votes       # 투표 결과 [MEMBER-참석자, ADMIN]
POST   /api/meetings/:id/chat       # 채팅 전송 [MEMBER-참석자, ADMIN]
GET    /api/meetings/:id/chat       # 채팅 조회 [MEMBER-참석자, ADMIN]
POST   /api/meetings/:id/sign       # 전자서명 [MEMBER-참석자, ADMIN]
```

#### 5.6 템플릿
```
GET    /api/templates               # 템플릿 목록
GET    /api/templates/:id           # 템플릿 상세
POST   /api/templates               # 템플릿 생성 [ADMIN]
PUT    /api/templates/:id           # 템플릿 수정 [ADMIN]
DELETE /api/templates/:id           # 템플릿 삭제 [ADMIN]
```

#### 5.7 관리
```
GET    /api/users                   # 사용자 목록 [ADMIN]
POST   /api/users                   # 사용자 생성 [ADMIN]
PUT    /api/users/:id               # 사용자 수정 [ADMIN]
DELETE /api/users/:id               # 사용자 삭제 [ADMIN]
GET    /api/departments             # 부서 목록
POST   /api/departments             # 부서 생성 [ADMIN]
GET    /api/committees              # 위원회 목록
POST   /api/committees              # 위원회 생성 [ADMIN]
GET    /api/guidelines              # 가이드 목록
POST   /api/guidelines              # 가이드 생성 [ADMIN]
```

---

### 6. 미들웨어 구성 (Next.js)

#### 6.1 middleware.ts
```typescript
export function middleware(request: NextRequest) {
  const token = request.cookies.get('accessToken');
  const { pathname } = request.nextUrl;
  
  // 1. IP 제한 (기존 유지)
  if (!isIpAllowed(getClientIp(request))) {
    return new NextResponse('Access Denied', { status: 403 });
  }
  
  // 2. 인증 체크
  if (pathname.startsWith('/auth')) {
    // 로그인 페이지는 토큰 있으면 대시보드로
    if (token && pathname === '/auth/login') {
      return NextResponse.redirect(new URL('/dashboard', request.url));
    }
    return NextResponse.next();
  }
  
  // 인증 필요 페이지
  if (!token) {
    return NextResponse.redirect(new URL('/auth/login', request.url));
  }
  
  // 3. 역할 기반 라우트 가드
  const user = decodeToken(token);
  
  if (pathname.startsWith('/admin') && user.role !== 'ADMIN') {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }
  
  if (pathname.startsWith('/meeting-room') && 
      user.role !== 'COMMITTEE_MEMBER' && 
      user.role !== 'ADMIN') {
    return new NextResponse('Forbidden', { status: 403 });
  }
  
  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
```

---

### 7. 네비게이션 플로우

#### 7.1 USER 플로우
```
로그인
  → 대시보드
    → 회의 일정 확인
      → 안건 작성 (/agendas/new?meetingId=123)
        → 표 편집
        → 파일 업로드
        → 임시저장 / 제출
      → 마이페이지에서 상태 확인
        → 수정요청 받음 → 수정 (/agendas/:id/edit)
```

#### 7.2 COMMITTEE_MEMBER 플로우
```
로그인
  → 대시보드
    → 회의 일정 확인
      → 참석 응답
      → 통합 회의록 사전 열람 (/minutes/:id)
    → 회의 진행 시
      → 회의실 입장 (/meeting-room/:id)
        → 안건별 투표
        → 채팅
        → 전자서명
    → 회의 종료 후
      → 최종 회의록 다운로드
```

#### 7.3 ADMIN 플로우
```
로그인
  → 대시보드
    → 회의 생성 (/admin/meetings/new)
      → 일시/장소 설정
      → 참석자 지정
      → 안건 마감일 설정
    → 안건 검토 (/admin/agendas)
      → 제출된 안건 확인
      → 승인 / 반려 / 수정요청
    → 회의 진행
      → 회의실 모더레이션
      → 투표 관리
    → 회의 종료
      → 최종 회의록 생성
```

---

## 📋 IA 설계 요약

### 핵심 원칙
1. **일관된 레이아웃**: 모든 페이지 사이드바 기반
2. **역할별 메뉴**: 권한에 따라 동적 표시
3. **회의 중심 플로우**: 회의 생성 → 안건 작성 → 진행 → 회의록
4. **명확한 액세스 제어**: 라우트 가드 + API 권한 체크

### 주요 페이지 개수
- **공통**: 6개 (대시보드, 회의 일정, 회의 상세, 마이페이지, 가이드, 검색)
- **USER**: 2개 (안건 작성, 안건 수정)
- **MEMBER**: 2개 (회의록 목록, 회의실)
- **ADMIN**: 7개 (회의 관리, 안건 검토, 템플릿, 위원, 부서, 위원회, 가이드 편집)
- **총**: 17개 주요 페이지

---

**설계 완료**: 2026-01-23  
**다음 단계**: 데이터 모델 설계 (ORM 스키마 + 마이그레이션)
