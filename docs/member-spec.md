# 웹 오락실 회원 기능 명세서 (Spec)

## 1. 회원가입·로그인 입력 규칙

> **가상 정보 안내**: 모든 회원 화면에 `"수업용 실습입니다. 실제 이름·생년월일 등 개인정보를 입력하지 마세요."` 문구를 표시한다.

| 항목 | DB 컬럼 | 필수 여부 | 규칙 | 오류 메시지(예시) |
|---|---|---|---|---|
| ID | `edu_member_profiles.member_id` | 필수 | 영문 소문자·숫자·`_`·`-`, 3~20자 (`/^[a-z0-9_-]{3,20}$/`), 대소문자 무시 중복 불가 | `ID는 영문 소문자·숫자·_·- 3~20자로 입력하세요.` / `이미 사용 중인 ID입니다.` |
| 이름 | `edu_member_profiles.display_name` | 필수 | 앞뒤 공백 제거 후 1~20자 | `이름을 1~20자로 입력하세요.` |
| 생년월일 | `edu_member_profiles.birth_date` | 가상 정보 입력 | **형식·날짜 검증하지 않음** (자유 입력, 화면 과다 입력 방지 `maxlength="30"`, 출력은 `textContent`) | — |
| 비밀번호 | `auth.users` | 필수 | **12자 이상**, 가입 시 비밀번호 확인란과 일치 | `비밀번호는 12자 이상 입력하세요.` / `비밀번호가 일치하지 않습니다.` |

### ID 전용 인증 매핑 규칙
- 내부 변환 함수: `toVirtualEmail(memberId)` → `${memberId.trim().toLowerCase()}@edu-arcade.invalid`
- 사용자는 화면 어디에서도 이메일을 입력하지 않으며, 오직 **ID + 비밀번호**로만 가입·로그인한다.
- 실습 프로젝트 Supabase Auth 설정: **Email Confirm = OFF**, **Minimum password length = 12** 권장.

## 2. 기능 명세

### M01. 회원가입 (`auth/signup.html`, `auth/signup.js`)
- 입력 항목: **ID**, **이름**, **생년월일(가상 정보)**, **비밀번호(12자 이상)**, **비밀번호 확인**.
- 검증 순서:
  1. ID 정규식(`/^[a-z0-9_-]{3,20}$/`) 검사 (입력값은 소문자 정규화)
  2. 이름 공백 제거 후 1~20자 검사
  3. 생년월일은 형식·날짜 검증 없이 문자열 그대로 저장 (`trim()`, 최대 30자)
  4. 비밀번호 12자 이상 및 비밀번호 확인 일치 검사
- 처리 흐름:
  1. `supabase.auth.signUp({ email: toVirtualEmail(memberId), password })` 호출
  2. 세션 확인 후 `edu_member_profiles`에 `{ user_id, member_id, display_name, birth_date }`를 `INSERT`
  3. 이미 가입된 ID(`User already registered` 또는 Postgres `23505`)는 `"이미 사용 중인 ID입니다."`로 표시
  4. 성공 시 `auth/profile.html`로 이동, 요청 중 버튼 비활성화로 중복 제출 차단

### M02. 로그인 (`auth/login.html`, `auth/login.js`)
- 입력 항목: **ID**, **비밀번호**만 사용.
- 이미 로그인된 상태로 접근하면 `auth/profile.html`로 이동한다.
- `supabase.auth.signInWithPassword({ email: toVirtualEmail(memberId), password })` 호출.
- 성공 시 `auth/profile.html` 또는 `index.html`로 이동, 실패 시 `"ID 또는 비밀번호를 확인하세요."` 표시.

### M03. 마이페이지 — 본인 조회 및 이름만 수정 (`auth/profile.html`, `auth/profile.js`)
- **보호 경로**: 비로그인 상태로 접근 시 `auth/login.html`로 리다이렉트한다.
- 로그인된 본인의 `edu_member_profiles` 1건을 조회해 아래 항목을 표시한다:
  - `ID` (`member_id`, 읽기 전용)
  - `이름` (`display_name`, 수정 가능)
  - `생년월일` (`birth_date`, 읽기 전용)
  - `가입일` (`created_at`, 읽기 전용)
- 이름 수정 시 `display_name` 컬럼만 `UPDATE`한다. (요청 중 중복 클릭 방지, 1~20자 검증)
- `member_id`, `birth_date`, `user_id` 등 다른 컬럼은 UI에서 읽기 전용이며 DB 컬럼 `GRANT`에서도 수정을 차단한다.

### M04. 로그아웃
- 마이페이지 및 메인 상단에서 `supabase.auth.signOut()` 실행 후 비로그인 상태로 전환(마이페이지에서는 `auth/login.html` 이동).

### M05. 메인 페이지 네비게이션 (`index.html`, `lib/member-nav.js`)
- 기존 게임 카드(가위바위보·테트리스·블랙잭), 검색, 카테고리, 실시간 랭킹은 그대로 유지한다.
- 상단 버튼 구성:
  - **공통**: `채팅방`(`lobby.html`), `멀티 대전 입장`(`games/rps/multi.html`), `랭킹`(`ranking.html`)
  - **비로그인**: `가입`(`auth/signup.html`), `로그인`(`auth/login.html`)
  - **로그인**: `마이페이지`(`auth/profile.html`, 본인 이름 표시), `로그아웃` 버튼
- `supabase.auth.getUser()`와 `onAuthStateChange`로 상태를 동기화하며 모든 텍스트는 `textContent`로 렌더링한다.

### M06. 회원 점수 연동 (`lib/member-scores.js`)
- 로그인된 회원의 `display_name`을 기본 별명으로 제공하거나 내 점수를 조회하는 보조 함수를 제공한다.
- 기존 `lib/scores.js`와 `scores` 테이블은 변경하지 않는다.

## 3. 보안 및 접근 제어 요구사항
- `edu_member_profiles`에 RLS 활성화 (`TO authenticated`, `(SELECT auth.uid()) = user_id`).
- `anon` 역할의 테이블 권한 전체 회수(`REVOKE ALL`).
- `authenticated` 역할의 `UPDATE`는 **`display_name` 컬럼만** `GRANT`.
- `user_metadata`는 인가·RLS 판단에 사용하지 않는다.
- 실제 API 키(민감 키), 비밀번호, 개인정보는 출력·저장·커밋하지 않는다.

## 4. 완료 조건 및 테스트 체크리스트
- [ ] **MT01**: 가상 정보(ID·이름·임의 생년월일·12자 이상 비밀번호)로 가입 → `edu_member_profiles` 본인 행 1건 생성
- [ ] **MT02**: 생년월일에 임의 문자열/비정형 값 입력 시 검증 오류 없이 정상 가입
- [ ] **MT03**: 비밀번호 11자 이하 입력 시 가입 차단 및 한국어 안내 표시
- [ ] **MT04**: 동일 ID(대소문자 변형 포함)로 중복 가입 시도 → 차단 및 `"이미 사용 중인 ID입니다."` 표시
- [ ] **MT05**: ID + 비밀번호 로그인 성공 → 마이페이지 진입 및 본인 정보 표시
- [ ] **MT06**: 비로그인 상태로 `auth/profile.html` 직접 접속 → `auth/login.html` 리다이렉트
- [ ] **MT07**: 마이페이지에서 본인 `이름`만 수정 성공 / 공백·21자 이상 차단
- [ ] **MT08**: 타인 계정으로 다른 회원 행 `SELECT`·`UPDATE` 시도 → RLS 차단(0건)
- [ ] **MT09**: 본인 계정으로 `member_id`·`birth_date` 등 이름 외 컬럼 `UPDATE` 시도 → DB `permission denied` 차단
- [ ] **MT10**: 메인 페이지에서 `가입·로그인·로그아웃·마이페이지·채팅방·멀티 대전 입장` 버튼 상태 전환 및 이동 정상, 기존 게임·랭킹 유지
