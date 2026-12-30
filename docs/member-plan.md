# 웹 오락실 회원 기능 기획서 (`member-plan.md`)

> 기존 웹 오락실(`index.html`, 게임 3종, 실시간 랭킹, 채팅방, 2인 대전)을 그대로 보존하면서, 회원 가입·로그인·마이페이지 기능을 추가하기 위한 기획서입니다.

---

## 1. 목적 및 범위

| 항목 | 내용 |
|---|---|
| 목적 | 기존 오락실에 간단한 회원 계정을 도입해 로그인 상태 확인, 마이페이지, 향후 회원 점수 연동을 지원한다. |
| 인증 방식 | Supabase Auth 또는 교육용 회원 테이블 연동 (실제 구현은 다음 장에서 진행) |
| 개인정보 원칙 | **가상 정보(테스트용 ID·이름·임의 생년월일)만 사용**하며, 실제 개인정보를 입력하지 않는다. |
| 보존 대상 | 기존 게임(`games/rps`, `games/tetris`, `games/blackjack`), 랭킹(`ranking.html`, `lib/scores.js`), 채팅방(`lobby.html`), 2인 대전(`games/rps/multi.html`), `lib/supabase.js`, `lib/rooms.js` 및 기존 RLS |

---

## 2. 회원 입력 항목 및 정책

### 2.1 회원가입 (4개 항목)
1. **ID**: 필수 입력, 앞뒤 공백 제거 후 소문자 기준 **영문 소문자·숫자·밑줄(`_`) `3~20자`**, **중복 불가** (Supabase Auth 연동 시 내부적으로 `<id>@arcade.local` 가상 이메일 형식으로 매핑)
2. **이름**: 필수 입력 (가상 닉네임/이름 사용)
3. **생년월일**: **필수 입력**으로 포함하되, **날짜 형식·유효성·연령 검증을 수행하지 않음**
4. **비밀번호**: 필수 입력, **최소 12자 이상**

> **인증 설정 전제**: 가상 이메일 매핑 방식을 사용하므로, 다음 장 구현 전 Supabase Dashboard(Authentication → Providers → Email)에서 **Confirm email 옵션을 비활성화**해야 가입 직후 로그인이 가능합니다.

### 2.2 로그인
- **ID**와 **비밀번호** 2개 항목만으로 로그인한다.

### 2.3 마이페이지 (`auth/profile.html`) 및 점수 연계
- 로그인한 회원의 ID, 이름, 생년월일 등 기본 프로필과 내 기록 요약을 확인한다.
- 기존 `scores` 테이블의 익명 저장·TOP 5 랭킹은 그대로 보존하며, `member-scores.js` 연동 시에는 기존 `scores`에 선택적 `user_id`(NULL 허용)를 추가하거나 회원 전용 조회 함수를 통해 비로그인 기능과 충돌 없이 확장한다.
- 비로그인 상태에서 직접 접근하면 로그인 페이지(`auth/login.html`)로 안내 또는 이동한다.

---

## 3. 메인 화면(`index.html`) 연계 설계

- **기존 입장 버튼 유지**: `⚔️ 2인 대전`(`games/rps/multi.html`), `💬 채팅방`(`lobby.html`), `🏆 랭킹`(`ranking.html`) 버튼을 그대로 유지한다.
- **회원 상태별 버튼 전환 (`lib/member-nav.js`)**:
  - **비로그인 상태**: `회원가입`(`auth/signup.html`), `로그인`(`auth/login.html`) 버튼 표시
  - **로그인 상태**: `마이페이지`(`auth/profile.html`), `로그아웃` 버튼(및 로그인한 ID/이름 표시) 전환
- **모바일·PC 대응**: `768px` 미만 모바일에서도 상단 버튼들이 겹치거나 가로 스크롤이 생기지 않도록 줄바꿈(`flex-wrap`) 및 `44×44px` 이상 터치 크기를 유지한다.

---

## 4. 예정 파일 구조 (구현은 다음 장에서 진행)

```text
web-arcade/
├── auth/
│   ├── signup.html / signup.js   # 회원가입 화면 및 검증·요청
│   ├── login.html  / login.js    # 로그인 화면 및 세션 처리
│   ├── profile.html / profile.js # 마이페이지 (회원 정보·내 기록)
│   └── auth.css                  # 인증/프로필 공통 스타일
├── lib/
│   ├── auth.js                   # 가입·로그인·로그아웃·세션 조회 공통 모듈
│   ├── member-nav.js             # 메인 상단 회원 버튼 상태 제어
│   └── member-scores.js          # 회원별 점수 조회/연동 확장용 모듈
└── docs/
    ├── member-plan.md            # 본 기획서
    ├── member-spec.md            # 기능 명세서
    └── member-schema.sql         # 회원 테이블·RLS 스키마 (다음 장 작성)
```
