-- =========================================================
-- MELLOW BEAN 마이페이지 준비 (처음에 한 번 실행, 다시 실행해도 안전)
--
-- 사용법
--   1. VS Code에서 이 파일 전체 선택(Ctrl+A) → 복사(Ctrl+C)
--   2. Supabase → SQL Editor → New query → 붙여넣기 → Run
--      (경고창이 뜨면 'Run this query' 클릭. drop policy 때문에 뜨는 것으로 안전합니다)
--   3. 맨 아래 확인 결과에 표 2개, 저장소 1개, 함수 1개가 보이면 성공
--
-- 01_setup_menus.sql 을 먼저 실행해 두어야 합니다. (menus 표가 필요)
-- =========================================================


-- ---------------------------------------------------------
-- 0) 메뉴 표 읽기 권한 (사이트에 메뉴가 안 나오던 문제 해결)
-- ---------------------------------------------------------
grant select on public.menus to anon, authenticated;


-- ---------------------------------------------------------
-- 1) 찜한 메뉴 표: favorites
--    회원 한 명이 같은 메뉴를 두 번 찜할 수 없음
--    회원이 탈퇴하거나 메뉴가 삭제되면 찜도 자동으로 지워짐
-- ---------------------------------------------------------
create table if not exists public.favorites (
  user_id    uuid        not null references auth.users (id) on delete cascade,
  menu_id    bigint      not null references public.menus (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, menu_id)
);

alter table public.favorites enable row level security;
grant select, insert, delete on public.favorites to authenticated;

drop policy if exists "본인 찜 보기" on public.favorites;
create policy "본인 찜 보기"
  on public.favorites for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "본인 찜 추가" on public.favorites;
create policy "본인 찜 추가"
  on public.favorites for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "본인 찜 삭제" on public.favorites;
create policy "본인 찜 삭제"
  on public.favorites for delete to authenticated
  using ((select auth.uid()) = user_id);


-- ---------------------------------------------------------
-- 2) 스탬프 표: stamps
--    kind = 'earn'   : 스탬프 1개 적립
--    kind = 'redeem' : 무료 음료 쿠폰 사용 (스탬프 10개 차감)
--    회원은 '보기'만 가능. 적립·사용은 사장님이 SQL로 (05_stamps_admin.sql)
-- ---------------------------------------------------------
create table if not exists public.stamps (
  id         bigint generated always as identity primary key,
  user_id    uuid        not null references auth.users (id) on delete cascade,
  kind       text        not null default 'earn' check (kind in ('earn', 'redeem')),
  menu_name  text,
  created_at timestamptz not null default now()
);

create index if not exists stamps_user_created_idx on public.stamps (user_id, created_at desc);

alter table public.stamps enable row level security;
grant select on public.stamps to authenticated;

drop policy if exists "본인 스탬프 보기" on public.stamps;
create policy "본인 스탬프 보기"
  on public.stamps for select to authenticated
  using ((select auth.uid()) = user_id);


-- ---------------------------------------------------------
-- 3) 프로필 사진 저장소: avatars
--    - 누구나 사진을 볼 수 있음 (공개 저장소)
--    - 회원은 자기 폴더(회원 id 이름의 폴더)에만 올리고 지울 수 있음
--    - jpg / png / webp, 2MB 이하
-- ---------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
set public             = excluded.public,
    file_size_limit    = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "avatars 본인 폴더 보기" on storage.objects;
create policy "avatars 본인 폴더 보기"
  on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "avatars 본인 폴더 올리기" on storage.objects;
create policy "avatars 본인 폴더 올리기"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "avatars 본인 폴더 바꾸기" on storage.objects;
create policy "avatars 본인 폴더 바꾸기"
  on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "avatars 본인 폴더 지우기" on storage.objects;
create policy "avatars 본인 폴더 지우기"
  on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);


-- ---------------------------------------------------------
-- 4) 회원 탈퇴 함수: delete_my_account()
--    로그인한 '본인' 계정만 삭제합니다. (다른 사람 계정은 지울 수 없음)
--    계정이 지워지면 favorites, stamps 도 자동으로 함께 지워집니다.
--    프로필 사진은 사이트(js/mypage.js)가 탈퇴 직전에 먼저 지웁니다.
-- ---------------------------------------------------------
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception '로그인이 필요합니다.';
  end if;

  delete from auth.users where id = uid;
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;


-- ---------------------------------------------------------
-- 5) 결과 확인
-- ---------------------------------------------------------
select '표'     as 종류, table_name as 이름 from information_schema.tables
  where table_schema = 'public' and table_name in ('favorites', 'stamps')
union all
select '저장소', id from storage.buckets where id = 'avatars'
union all
select '함수',   routine_name from information_schema.routines
  where routine_schema = 'public' and routine_name = 'delete_my_account';
