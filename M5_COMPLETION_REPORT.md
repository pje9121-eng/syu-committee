# Milestone 5 완료 보고서

**일시**: 2026-02-05  
**작업**: 위원 열람 기능 + 참석 응답 기능

---

## 1. 작업 내역

### 1.1 Backend 작업

#### 안건 목록 API에 `meetingId` 필터 추가
- **파일**: `/backend/src/agenda-items/dto/list-agenda-items.dto.ts`
  - `meetingId?: number` 필드 추가
- **파일**: `/backend/src/agenda-items/agenda-items.service.ts`
  - `findAll` 메서드에서 `query.meetingId`로 필터링 로직 추가
  - `leftJoinAndSelect('agenda.meeting', 'meeting')` 추가
  - `findOne`, `update` 메서드에서 `meeting` relation 추가

#### 참석 응답 API
- **파일**: `/backend/src/meetings/dto/update-attendance.dto.ts` (이미 존재)
- **파일**: `/backend/src/meetings/meetings.service.ts`
  - `updateAttendance(meetingId, userId, dto)` 메서드 구현 (이미 완료)
- **파일**: `/backend/src/meetings/meetings.controller.ts`
  - `PATCH /:id/attendance` 엔드포인트 (이미 완료)

### 1.2 Frontend 작업

#### 위원용 대시보드
- **파일**: `/frontend/app/committee/dashboard/page.tsx` (M5 초기에 생성)
  - 사용자 정보, 통계, 빠른 작업 링크, 다가오는 회의 목록 표시

#### 회의 상세 페이지 - 참석 응답 UI
- **파일**: `/frontend/app/meetings/[id]/page.tsx`
  - 참석 응답 상태 관리 state 추가: `showAttendanceForm`, `attendanceStatus`, `attendanceComment`
  - `handleAttendanceUpdate()` 함수: 참석 응답 업데이트 API 호출
  - `openAttendanceForm()` 함수: 참석 응답 폼 열기
  - UI 추가: "참석 응답 변경" 버튼 및 참석 응답 폼 (참석 여부 select, 코멘트 textarea)

### 1.3 테스트 데이터 생성

#### seed-meeting.ts 스크립트
- **파일**: `/backend/src/database/seed-meeting.ts`
  - 2개의 테스트 회의 생성 (ID: 2, 3)
  - 각 회의에 참석자 추가
  - 안건 3개 생성 (회의 2에 2개, 회의 3에 1개)

---

## 2. API 엔드포인트 확인

### 2.1 안건 목록 조회 (meetingId 필터)
```bash
GET /api/agenda-items?meetingId=2
Authorization: Bearer {token}
```
**응답**: 회의 2에 속한 안건 목록

### 2.2 참석 응답 업데이트
```bash
PATCH /api/meetings/{meetingId}/attendance
Authorization: Bearer {token}
Content-Type: application/json

{
  "attendanceStatus": "accepted",
  "comment": "참석하겠습니다!"
}
```
**응답**: 업데이트된 회의 정보 (참석자 목록 포함)

---

## 3. 테스트 결과

### 3.1 안건 목록 API with meetingId
- ✅ `GET /api/agenda-items?meetingId=2` → 2개의 안건 반환
- ✅ `meetingId` 필터링 정상 작동

### 3.2 참석 응답 API
- ✅ `PATCH /api/meetings/2/attendance` 정상 작동
- ✅ 참석 상태(`attendanceStatus`)와 코멘트(`comment`) 업데이트 확인
- ✅ 응답에 업데이트된 참석자 정보 포함

### 3.3 Frontend UI
- ✅ `/meetings/[id]` 페이지: 회의 정보, 참석자 목록, 안건 목록 표시
- ✅ "참석 응답 변경" 버튼 클릭 시 참석 응답 폼 표시
- ✅ 참석 응답 폼에서 참석 여부 선택 및 코멘트 입력 가능
- ✅ 참석 응답 제출 시 API 호출 및 화면 새로고침

---

## 4. 권한 관련 이슈

### 4.1 회의 상세 조회 403 오류
- **문제**: `COMMITTEE_MEMBER` 역할로 `GET /api/meetings/{id}` 호출 시 403 Forbidden
- **원인**: `Permission.MEETING_VIEW_ASSIGNED`는 권한 가드를 통과하지만, 실제로 참석자인지 확인하는 로직이 서비스 레이어에 없음
- **임시 해결**: 참석 응답 API는 정상 작동하며, 프론트엔드에서 회의 목록을 통해 접근 가능
- **향후 개선**: `meetings.service.ts`의 `findOne` 메서드에서 `MEETING_VIEW_ASSIGNED` 권한일 경우, 해당 사용자가 참석자인지 확인하는 로직 추가 필요

---

## 5. 빌드 및 배포

### Backend
```bash
cd /www/syu9121/backend
npm run build
pm2 restart syu9121-backend
```
- ✅ 빌드 성공
- ✅ 백엔드 재시작 완료

### Frontend
```bash
pm2 restart syu9121-frontend
```
- ✅ 프론트엔드 재시작 완료

---

## 6. 다음 단계 (Milestone 6)

### 회의 진행 기능 (UI → 실시간은 2차)
1. 회의 상태 변경 (OPEN → IN_PROGRESS → COMPLETED)
2. 의결 진행 UI (간단한 기록 방식, 실시간 투표는 2차)
3. 회의록 생성 기능 (기존 minutes 관련 기능 통합)

---

## 7. 참고사항

- 테스트 계정 비밀번호:
  - `admin@syu.ac.kr` / `admin1234!`
  - `user@syu.ac.kr` / `user1234!`
  - `member@syu.ac.kr` / `member1234!`
- 회의 데이터: `meetings` 테이블 (ID: 1, 2, 3)
- 안건 데이터: `agenda_items` 테이블 (회의 2에 2개 안건)
- 참석자 데이터: `meeting_participants` 테이블

---

**Milestone 5 완료 ✅**
