-- 별도 Supabase 실습 프로젝트 전용 SQL
-- 주의: 실행 전 Supabase 대시보드 상단이 실습 프로젝트인지 확인하세요. (운영 프로젝트 실행 금지)
-- 참고: ID 전용 로그인을 위해 Auth > Providers > Email > Confirm email을 OFF,
--       최소 비밀번호 길이를 12자로 설정하는 것을 권장합니다.

-- 1. 회원 프로필 테이블 생성 (가상 정보 전용, 생년월일 형식 검증 없음)
create table if not exists public.edu_member_profiles (
    user_id uuid primary key references auth.users (id) on delete cascade,
    member_id text not null,
    display_name text not null,
    birth_date text not null default '',
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint edu_member_profiles_member_id_format
        check (member_id ~ '^[a-z0-9_-]{3,20}$'),
    constraint edu_member_profiles_display_name_len
        check (char_length(btrim(display_name)) between 1 and 20)
);

-- 2. 회원 ID 대소문자 무시 중복 방지 인덱스
create unique index if not exists edu_member_profiles_member_id_lower_idx
    on public.edu_member_profiles (lower(member_id));

-- 3. updated_at 자동 갱신 트리거 (SECURITY INVOKER)
create or replace function public.set_edu_member_profiles_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
    new.updated_at := pg_catalog.now();
    return new;
end;
$$;

drop trigger if exists trg_edu_member_profiles_updated_at
    on public.edu_member_profiles;

create trigger trg_edu_member_profiles_updated_at
    before update on public.edu_member_profiles
    for each row
    execute function public.set_edu_member_profiles_updated_at();

-- 4. RLS 활성화
alter table public.edu_member_profiles enable row level security;

-- 5. 최소 권한 설정 (비로그인 차단 + authenticated는 이름 컬럼만 UPDATE 허용)
revoke all on public.edu_member_profiles from public, anon, authenticated;

grant select
    on public.edu_member_profiles
    to authenticated;

grant insert (user_id, member_id, display_name, birth_date)
    on public.edu_member_profiles
    to authenticated;

grant update (display_name)
    on public.edu_member_profiles
    to authenticated;

-- 6. RLS 정책 (본인 행만 조회·생성·수정)
drop policy if exists "edu_member_profiles_select_own"
    on public.edu_member_profiles;
create policy "edu_member_profiles_select_own"
    on public.edu_member_profiles
    for select
    to authenticated
    using ((select auth.uid()) = user_id);

drop policy if exists "edu_member_profiles_insert_own"
    on public.edu_member_profiles;
create policy "edu_member_profiles_insert_own"
    on public.edu_member_profiles
    for insert
    to authenticated
    with check ((select auth.uid()) = user_id);

drop policy if exists "edu_member_profiles_update_own"
    on public.edu_member_profiles;
create policy "edu_member_profiles_update_own"
    on public.edu_member_profiles
    for update
    to authenticated
    using ((select auth.uid()) = user_id)
    with check ((select auth.uid()) = user_id);
