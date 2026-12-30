-- 교육용 웹 오락실 회원 프로필 스키마 (실습 프로젝트용)
-- 주의: 기존 scores 테이블, edu_room_action 함수 및 기존 RLS는 변경하지 않습니다.

create table if not exists public.edu_member_profiles (
    user_id uuid primary key references auth.users (id) on delete cascade,
    login_id text not null unique,
    name text not null,
    birth text not null,
    created_at timestamptz not null default now(),
    constraint edu_member_profiles_login_id_format
        check (login_id ~ '^[a-z0-9_]{3,20}$'),
    constraint edu_member_profiles_name_length
        check (char_length(btrim(name)) between 1 and 30),
    constraint edu_member_profiles_birth_length
        check (char_length(btrim(birth)) between 1 and 30)
);

-- RLS 활성화 (기본 모든 접근 차단)
alter table public.edu_member_profiles enable row level security;

-- 1. 내 회원 정보만 읽기 (익명 차단, 로그인 사용자 본인 행만 허용)
drop policy if exists "member_select_own" on public.edu_member_profiles;
create policy "member_select_own"
on public.edu_member_profiles
for select
to authenticated
using (auth.uid() = user_id);

-- 2. 내 회원 프로필만 생성 (ID 중복은 login_id UNIQUE 제약으로 차단)
drop policy if exists "member_insert_own" on public.edu_member_profiles;
create policy "member_insert_own"
on public.edu_member_profiles
for insert
to authenticated
with check (auth.uid() = user_id);

-- 3. 이름(name) 컬럼만 수정 허용 (login_id, birth, user_id 수정 차단)
revoke update on public.edu_member_profiles from anon, authenticated;
grant update (name) on public.edu_member_profiles to authenticated;

drop policy if exists "member_update_own_name" on public.edu_member_profiles;
create policy "member_update_own_name"
on public.edu_member_profiles
for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);
