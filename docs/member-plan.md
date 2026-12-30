# 웹 오락실 회원 기능 기획서 (Plan)

## 1. 목표
- 기존 웹 오락실(가위바위보·테트리스·블랙잭·실시간 채팅방·2인 대전)에 **Supabase Auth 기반 회원 기능**을 추가한다.
- **수업용 가상 정보**만 사용해 **ID · 이름 · 생년월일 · 비밀번호(12자 이상)**로 회원가입하고, **ID와 비밀번호**로만 로그인할 수 있게 설계한다.
- 회원은 **본인 정보만 조회**하고, 수정은 **이름(`display_name`)만** 가능하도록 DB(RLS + 컬럼 권한)와 화면을 함께 설계한다.
- 별도 Supabase 실습 프로젝트에서 검증하며, 기존 게임 로직·랭킹·운영 DB는 보존한다.

## 2. 범위 및 원칙
- **가상 정보 전용**: 실제 이름·실제 생년월일·개인 이메일 등 개인정보를 입력하지 않도록 화면에 안내한다. 생년월일은 자유 입력(검증 없음)으로 처리한다.
- **ID 전용 인증 구조**: Supabase Auth는 내부적으로 이메일 형식을 요구하므로, 입력받은 `ID`를 내부 가상 이메일(`{id}@edu-arcade.invalid`)로 자동 변환해 가입·로그인한다. (실습 프로젝트 Auth 설정에서 `Confirm email = OFF` 필요)
- **중복 및 보안**: 1계정 1프로필(`user_id` PK), 회원 ID 대소문자 무시 유니크 인덱스, 비밀번호 12자 이상, 공개용 `publishable` 키만 사용.
- **기존 기능 보존**: 비로그인 사용자도 기존 1인용 게임, 랭킹, 채팅방, 2인 대전을 그대로 이용할 수 있다.

## 3. 메인 페이지 및 화면 구성
- **메인 페이지 (`index.html`) 상단 버튼 설계**
  - **공통 노출**: `채팅방`(`lobby.html`), `멀티 대전 입장`(`games/rps/multi.html`), `랭킹`(`ranking.html`)
  - **비로그인 시**: `가입`(`auth/signup.html`), `로그인`(`auth/login.html`)
  - **로그인 시**: `마이페이지`(`auth/profile.html`, 본인 이름 표시), `로그아웃`
- **회원 페이지 (`auth/`)**
  - `auth/signup.html`, `auth/signup.js`: 회원가입 (ID, 이름, 생년월일, 비밀번호 12자 이상, 비밀번호 확인)
  - `auth/login.html`, `auth/login.js`: 로그인 (ID, 비밀번호)
  - `auth/profile.html`, `auth/profile.js`: 마이페이지 (보호 경로, 본인 ID·이름·생년월일·가입일 조회, 이름만 수정, 로그아웃)
  - `auth/auth.css`: 회원 페이지 공통 스타일
- **공통 모듈 (`lib/`)**
  - `lib/auth.js`: ID→가상 이메일 변환, 가입·로그인·로그아웃·본인 프로필 조회·이름 수정 공통 함수
  - `lib/member-nav.js`: 메인 등 상단 회원 버튼 상태 전환(`가입/로그인` ↔ `마이페이지/로그아웃`)
  - `lib/member-scores.js`: 로그인 회원 기준 점수 조회/연동 헬퍼
- **문서 (`docs/`)**
  - `docs/member-plan.md`, `docs/member-spec.md`, `docs/member-schema.sql`

## 4. 진행 단계
1. **기획·명세·스키마 확정** (`docs/member-plan.md`, `docs/member-spec.md`, `docs/member-schema.sql`)
2. **실습 프로젝트 DB·Auth 설정 (사용자 직접 실행)**: `docs/member-schema.sql` 실행, Email Confirm OFF, 최소 비밀번호 길이 12 설정
3. **공통 모듈 구현** (`lib/auth.js`, `lib/member-nav.js`, `lib/member-scores.js`)
4. **회원 UI·로직 구현** (`auth/auth.css`, `auth/signup.*`, `auth/login.*`, `auth/profile.*`)
5. **메인 네비게이션 연동 및 테스트**: `index.html` 버튼 연동 후 가입·ID 중복·로그인·마이페이지·이름만 수정·로그아웃 검증
