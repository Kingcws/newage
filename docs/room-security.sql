-- 웹 오락실 방/좌석 보안 및 Private 채널 RLS SQL
-- 안내: 기존 scores 테이블, edu_member_profiles 테이블 및 기존 공개 설정은 무단 변경하지 않습니다.
-- Supabase Dashboard -> SQL Editor에서 실행하세요.

-- 1. 좌석 테이블에 회원 ID(auth.uid()) 연결 및 중복 좌석 방지
alter table if exists public.edu_room_seats
    add column if not exists user_id uuid references auth.users (id) on delete cascade;

-- 동일 방에 동일 계정이 중복 좌석을 차지하지 못하도록 제한 (다중 탭 충돌 방지)
create unique index if not exists idx_edu_room_seats_room_user
    on public.edu_room_seats (room_code, user_id)
    where user_id is not null;

-- RLS 성능 향상을 위한 인덱스
create index if not exists idx_edu_room_seats_user_room_exp
    on public.edu_room_seats (user_id, room_code, expires_at);

-- 2. edu_room_action RPC 실행 권한: 비회원(anon) 차단, 로그인 회원(authenticated)만 허용
revoke all on function public.edu_room_action(text, text, text, text, integer, uuid) from public, anon;
grant execute on function public.edu_room_action(text, text, text, text, integer, uuid) to authenticated;

-- 참고: 기존 edu_room_action 함수 내부(SECURITY DEFINER SET search_path = public)에
-- 아래 검증을 포함해 사용하세요:
--   1) if auth.uid() is null then raise exception '로그인이 필요합니다.'; end if;
--   2) if not exists (select 1 from public.edu_member_profiles where user_id = auth.uid()) then
--          raise exception '마이페이지에서 프로필을 먼저 완료하세요.';
--      end if;
--   3) delete from public.edu_room_seats where expires_at <= now(); -- 만료 좌석 정리
--   4) create/join 시 user_id = auth.uid(), token = p_token 함께 저장
--   5) renew/leave 시 where room_code = p_code and token = p_token and user_id = auth.uid()

-- 3. Private Realtime 채널(private: true) 방 참가자 전용 RLS
alter table realtime.messages enable row level security;

drop policy if exists "edu_private_room_select" on realtime.messages;
create policy "edu_private_room_select"
on realtime.messages
for select
to authenticated
using (
    exists (
        select 1
        from public.edu_room_seats s
        join public.edu_rooms r on r.code = s.room_code
        where s.user_id = auth.uid()
          and s.expires_at > now()
          and (
              (r.kind = 'chat'   and realtime.topic() = 'arcade:' || r.code) or
              (r.kind = 'rps'    and realtime.topic() = 'rps:' || r.code) or
              (r.kind = 'tetris' and realtime.topic() = 'tetris:' || r.code)
          )
    )
);

drop policy if exists "edu_private_room_insert" on realtime.messages;
create policy "edu_private_room_insert"
on realtime.messages
for insert
to authenticated
with check (
    exists (
        select 1
        from public.edu_room_seats s
        join public.edu_rooms r on r.code = s.room_code
        where s.user_id = auth.uid()
          and s.expires_at > now()
          and (
              (r.kind = 'chat'   and realtime.topic() = 'arcade:' || r.code) or
              (r.kind = 'rps'    and realtime.topic() = 'rps:' || r.code) or
              (r.kind = 'tetris' and realtime.topic() = 'tetris:' || r.code)
          )
    )
);
