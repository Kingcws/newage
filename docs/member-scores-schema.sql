-- 회원 점수 분리(edu_member_scores) 및 이전 익명 저장(scores) 차단 SQL
-- 기존 scores 데이터는 삭제하지 않고 보존합니다.
-- Supabase Dashboard -> SQL Editor에서 실행하세요.

-- 1. 회원 점수 테이블 (user_id는 서버 auth.uid() 기본값으로 결정)
create table if not exists public.edu_member_scores (
    id bigserial primary key,
    user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
    display_name text not null,
    game text not null check (game in ('rps', 'tetris', 'blackjack')),
    score integer not null check (score between 0 and 1000000),
    created_at timestamptz not null default now()
);

create index if not exists idx_edu_member_scores_user_created
    on public.edu_member_scores (user_id, created_at desc);

create index if not exists idx_edu_member_scores_game_score
    on public.edu_member_scores (game, score desc, created_at asc);

alter table public.edu_member_scores enable row level security;

-- 본인 기록만 조회 (타인 기록 접근 차단)
drop policy if exists "member_scores_select_own" on public.edu_member_scores;
create policy "member_scores_select_own"
on public.edu_member_scores
for select
to authenticated
using (auth.uid() = user_id);

-- 로그인 + 프로필 완료 회원만 본인(auth.uid()) 점수로 저장
drop policy if exists "member_scores_insert_own" on public.edu_member_scores;
create policy "member_scores_insert_own"
on public.edu_member_scores
for insert
to authenticated
with check (
    auth.uid() = user_id
    and exists (
        select 1 from public.edu_member_profiles p
        where p.user_id = auth.uid()
    )
);

-- 2. 공개 랭킹 전용 함수 (가상 이름과 점수만 반환)
create or replace function public.edu_public_ranking(p_game text)
returns table (display_name text, score integer)
language sql
security definer
set search_path = public
as $$
    select s.display_name, s.score
    from public.edu_member_scores s
    where s.game = p_game
      and p_game in ('rps', 'tetris', 'blackjack')
    order by s.score desc, s.created_at asc
    limit 5;
$$;

revoke all on function public.edu_public_ranking(text) from public;
grant execute on function public.edu_public_ranking(text) to anon, authenticated;

-- 3. 이전 scores 익명 저장 경로 차단 (기존 데이터 보존)
revoke insert, update, delete on public.scores from anon, authenticated;
