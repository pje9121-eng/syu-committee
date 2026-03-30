# 접속 가이드

## ✅ 페이지 접속 정보

### 기본 URL
- **프론트엔드**: http://syu9121.sda.ai.kr:4022
- **백엔드 API**: http://syu9121.sda.ai.kr:3022

---

## 📍 주요 페이지 경로

### 1. 로그인 페이지 (역할 선택 기능 추가됨!)
**URL**: http://syu9121.sda.ai.kr:4022/auth/login

**테스트 계정**:
- ✅ 관리자 (Admin)
  - 이메일: `admin@syu.ac.kr`
  - 비밀번호: `admin1234!`
  - 로그인 후 → `/admin` 이동

- ✅ 안건작성자 (Lv.4)
  - 이메일: `user@syu.ac.kr`
  - 비밀번호: `user1234!`
  - 로그인 후 → `/dashboard` 이동

- ✅ 위원회 위원 (위원)
  - 이메일: `member@syu.ac.kr`
  - 비밀번호: `member1234!`
  - 로그인 후 → `/committee/dashboard` 이동

### 2. 메인 페이지
**URL**: http://syu9121.sda.ai.kr:4022

### 3. 대시보드 (로그인 필요)
- 안건작성자 대시보드: http://syu9121.sda.ai.kr:4022/dashboard
- 위원 대시보드: http://syu9121.sda.ai.kr:4022/committee/dashboard
- 관리자 대시보드: http://syu9121.sda.ai.kr:4022/admin

### 4. 회의 관련 페이지
- 회의 목록: http://syu9121.sda.ai.kr:4022/meetings
- 회의 상세: http://syu9121.sda.ai.kr:4022/meetings/1
- 회의 상세: http://syu9121.sda.ai.kr:4022/meetings/2

### 5. 관리자 페이지
- 관리자 메인: http://syu9121.sda.ai.kr:4022/admin
- 안건 관리: http://syu9121.sda.ai.kr:4022/admin/agendas

---

## 🔥 새로 추가된 기능

### 1. 로그인 페이지
- **라디오 버튼으로 역할 선택**
  - 관리자 / 안건작성자 / 위원회 위원 중 선택
  - 선택한 역할로 자동 로그인
  
- **역할별 자동 리다이렉트**
  - ADMIN → `/admin`
  - USER → `/dashboard`
  - COMMITTEE_MEMBER → `/committee/dashboard`

### 2. 대시보드 좌측 사이드바
- **메뉴 항목**:
  - 대시보드
  - 회의 목록
  - 안건 제출
  - 검색
  - 가이드
  - 로그아웃 (빨간색)

- **햄버거 메뉴**: 사이드바 열기/닫기 토글

- **사용자 정보 카드**: 이름, 이메일, 역할 표시

---

## 🧪 테스트 시나리오

### 시나리오 1: 안건작성자 로그인
1. http://syu9121.sda.ai.kr:4022/auth/login 접속
2. "안건작성자 (Lv.4)" 라디오 버튼 선택
3. "안건작성자(으)로 로그인" 버튼 클릭
4. `/dashboard` 페이지로 자동 이동
5. 좌측 사이드바 확인
6. "회의 목록" 메뉴 클릭하여 회의 조회

### 시나리오 2: 위원회 위원 로그인
1. 로그인 페이지에서 "위원회 위원 (위원)" 선택
2. 로그인 후 `/committee/dashboard` 이동
3. 다가오는 회의 확인
4. 회의 상세 페이지에서 "참석 응답 변경" 클릭
5. 참석 여부 선택 및 코멘트 입력

### 시나리오 3: 관리자 로그인
1. "관리자 (Admin)" 선택 및 로그인
2. `/admin` 관리자 페이지 이동
3. 좌측 사이드바에서 "안건 관리" 클릭
4. 제출된 안건 목록 확인
5. 안건 승인/반려 기능 사용

---

## 🛠 PM2 상태 확인

```bash
# PM2 프로세스 상태
pm2 list

# 로그 확인
pm2 logs syu9121-frontend --lines 20
pm2 logs syu9121-backend --lines 20

# 재시작 (필요시)
pm2 restart syu9121-frontend
pm2 restart syu9121-backend
```

---

## 📝 개발 모드 정보

- **프론트엔드**: Next.js 16.0.10 (Turbopack, 개발 모드)
- **백엔드**: NestJS (빌드 완료, 프로덕션 모드)
- **Hot Reload**: 프론트엔드 코드 변경 시 자동 새로고침

---

## 🚨 문제 해결

### 페이지가 로드되지 않는 경우
```bash
# 1. PM2 상태 확인
pm2 list

# 2. 프론트엔드 재시작
pm2 restart syu9121-frontend

# 3. 캐시 클리어 후 재시작
cd /www/syu9121/frontend
rm -rf .next
pm2 restart syu9121-frontend
```

### 로그인이 안 되는 경우
```bash
# 백엔드 로그 확인
pm2 logs syu9121-backend --lines 30

# 백엔드 재시작
pm2 restart syu9121-backend
```

---

**모든 기능이 정상 작동 중입니다!** ✅

이제 http://syu9121.sda.ai.kr:4022/auth/login 에서 테스트하실 수 있습니다.
