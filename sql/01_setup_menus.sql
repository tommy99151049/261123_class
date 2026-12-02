-- =========================================================
-- MELLOW BEAN 메뉴 테이블 만들기 (처음에 한 번만 실행)
--
-- 사용법
--   1. Supabase → 왼쪽 메뉴 SQL Editor → New query
--   2. 이 파일 내용을 전부 복사해서 붙여넣기
--   3. 오른쪽 아래 Run 클릭
--   4. Table Editor → menus 에서 메뉴 4줄이 보이면 성공
--
-- 여러 번 실행해도 표나 메뉴가 중복으로 생기지 않습니다.
-- 이전 버전을 이미 실행했다면, 이 파일을 한 번 더 실행하세요.
-- (팝업용 긴 설명 칸 detail 이 추가됩니다)
-- =========================================================


-- ---------------------------------------------------------
-- 1) 메뉴 표 만들기
--    사이트 메뉴 카드 구성과 1:1로 맞춤
--    [사진] → [한글 이름] → [영문 이름] → [설명] → [가격]
-- ---------------------------------------------------------
create table if not exists public.menus (
  id          bigint generated always as identity primary key,
  name_ko     text    not null,                     -- 메뉴 이름 (한글)   예: 카페 라떼
  name_en     text,                                 -- 메뉴 이름 (영문)   예: Cafe Latte
  description text,                                 -- 짧은 설명 (카드 + 팝업)
  detail      text,                                 -- 긴 설명 (팝업에만 보임, 줄바꿈 가능)
  price      integer not null check (price >= 0),  -- 가격 (숫자만)     예: 5000  → 사이트에는 "5,000원"
  image_url   text,                                 -- 사진 경로         예: images/cafe-latte.jpg
  image_alt   text,                                 -- 사진 설명 (눈이 불편한 분을 위한 대체 글)
  sort_order  integer not null default 0,           -- 보여줄 순서 (작을수록 앞)
  is_visible  boolean not null default true,        -- true: 사이트에 보임 / false: 숨김
  created_at  timestamptz not null default now()
);

-- 예전 버전으로 표를 이미 만든 경우: 팝업용 긴 설명 칸만 추가
alter table public.menus add column if not exists detail text;


-- ---------------------------------------------------------
-- 2) 보안 규칙 (RLS)
--    사이트 방문자는 '보이기(is_visible = true)' 메뉴를 읽기만 가능
--    추가·수정·삭제는 Supabase 화면(SQL Editor, Table Editor)에서만 가능
-- ---------------------------------------------------------
alter table public.menus enable row level security;

-- 사이트 방문자(anon)에게 표 '읽기' 권한만 주기
-- (최근 Supabase는 새 표에 이 권한을 자동으로 주지 않음.
--  어떤 메뉴를 읽을 수 있는지는 아래 정책이 다시 제한함)
grant select on public.menus to anon, authenticated;

drop policy if exists "누구나 공개 메뉴 조회" on public.menus;

create policy "누구나 공개 메뉴 조회"
  on public.menus
  for select
  to anon, authenticated
  using (is_visible = true);


-- ---------------------------------------------------------
-- 3) 지금 사이트에 있는 메뉴 4개 넣기
--    표가 비어 있을 때만 넣습니다. (두 번 실행해도 중복 없음)
-- ---------------------------------------------------------
insert into public.menus (name_ko, name_en, description, price, image_url, image_alt, sort_order)
select * from (values
  ('카페 라떼',   'Cafe Latte',       '고소한 원두와 부드러운 우유의 기본 라떼',          5000, 'images/cafe-latte.jpg',       '잎사귀 라떼아트가 그려진 유리잔 카페 라떼', 1),
  ('딸기 라떼',   'Strawberry Latte', '직접 만든 딸기청을 넣은 달콤한 라떼',              6500, 'images/strawberry-latte.jpg', '딸기를 올린 분홍빛 딸기 라떼',              2),
  ('레몬 에이드', 'Lemon Ade',        '상큼한 레몬과 탄산의 시원한 한 잔',                6000, 'images/lemon-ade.jpg',        '줄무늬 빨대를 꽂은 노란 레몬 에이드',       3),
  ('티라미수',    'Tiramisu',         '에스프레소를 머금은 부드러운 마스카포네 케이크',  7000, 'images/tiramisu.jpg',         '초콜릿 장식을 올린 티라미수',               4)
) as seed(name_ko, name_en, description, price, image_url, image_alt, sort_order)
where not exists (select 1 from public.menus);


-- ---------------------------------------------------------
-- 4) 기본 메뉴 4개에 팝업용 긴 설명 넣기
--    (detail 이 비어 있는 경우에만. 직접 고친 내용은 덮어쓰지 않음)
-- ---------------------------------------------------------
update public.menus m
set detail = d.detail
from (values
  ('카페 라떼',   E'매일 아침 직접 볶은 하우스 블렌드 에스프레소에 부드럽게 스팀한 우유를 더했습니다.\nHOT / ICED 모두 가능하며, 오트 우유로 바꿀 수 있어요.'),
  ('딸기 라떼',   E'국내산 생딸기로 매주 직접 담그는 딸기청이 들어갑니다.\n커피가 들어가지 않아 아이들도 즐길 수 있어요.'),
  ('레몬 에이드', E'레몬을 통째로 착즙해 탄산수와 섞은 수제 에이드입니다.\n덜 달게 원하시면 주문할 때 말씀해 주세요.'),
  ('티라미수',    E'에스프레소에 적신 레이디핑거와 마스카포네 크림을 겹겹이 쌓아 하루 동안 숙성했습니다.\n커피와 함께 드시면 더 좋아요.')
) as d(name_ko, detail)
where m.name_ko = d.name_ko
  and m.detail is null;


-- ---------------------------------------------------------
-- 5) 결과 확인: 아래 표에 메뉴 4줄이 나오면 성공
-- ---------------------------------------------------------
select id, sort_order, name_ko, name_en, price, is_visible, detail
from public.menus
order by sort_order;
