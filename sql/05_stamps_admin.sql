-- =========================================================
-- MELLOW BEAN 스탬프 관리 (사장님용, 필요한 블록만 골라서 실행)
--
-- 규칙: 스탬프 10개 = 무료 음료 1잔
-- 회원은 이메일로 찾습니다. 카카오·구글 회원도 [0]에서 이메일을 확인할 수 있어요.
--
-- ⚠️ 전체를 한꺼번에 실행하지 마세요. 원하는 블록 하나만 복사해서 실행합니다.
-- =========================================================


-- ---------------------------------------------------------
-- [0] 회원별 스탬프 현황 보기
-- ---------------------------------------------------------
select
  u.email                                                        as 이메일,
  coalesce(u.raw_user_meta_data ->> 'mb_name',
           u.raw_user_meta_data ->> 'name',
           u.raw_user_meta_data ->> 'full_name')                 as 이름,
  count(s.id) filter (where s.kind = 'earn')                     as 총적립,
  count(s.id) filter (where s.kind = 'redeem')                   as 쿠폰사용,
  count(s.id) filter (where s.kind = 'earn')
    - 10 * count(s.id) filter (where s.kind = 'redeem')          as 현재스탬프
from auth.users u
left join public.stamps s on s.user_id = u.id
group by u.id, u.email, u.raw_user_meta_data
order by 현재스탬프 desc;


-- ---------------------------------------------------------
-- [1] 스탬프 1개 찍어주기
-- ---------------------------------------------------------
insert into public.stamps (user_id, kind, menu_name)
select id, 'earn', '카페 라떼'          -- 여기를 바꾸세요: 주문한 메뉴 이름
from auth.users
where email = 'you@example.com';        -- 여기를 바꾸세요: 회원 이메일


-- ---------------------------------------------------------
-- [2] 스탬프 여러 개 한 번에 찍어주기 (예: 3잔 주문)
-- ---------------------------------------------------------
insert into public.stamps (user_id, kind, menu_name)
select u.id, 'earn', '카페 라떼'        -- 여기를 바꾸세요: 메뉴 이름
from auth.users u, generate_series(1, 3) -- 여기를 바꾸세요: 개수
where u.email = 'you@example.com';      -- 여기를 바꾸세요: 회원 이메일


-- ---------------------------------------------------------
-- [3] 무료 음료 쿠폰 사용 (스탬프 10개 차감)
--     현재 스탬프가 10개 이상일 때만 들어갑니다.
-- ---------------------------------------------------------
insert into public.stamps (user_id, kind, menu_name)
select u.id, 'redeem', '무료 음료 쿠폰 사용'
from auth.users u
where u.email = 'you@example.com'       -- 여기를 바꾸세요: 회원 이메일
  and (select count(*) filter (where kind = 'earn')
            - 10 * count(*) filter (where kind = 'redeem')
       from public.stamps where user_id = u.id) >= 10;


-- ---------------------------------------------------------
-- [4] 잘못 찍은 스탬프 1개 취소 (가장 최근 적립 1개 삭제)
-- ---------------------------------------------------------
delete from public.stamps
where id = (
  select s.id from public.stamps s
  join auth.users u on u.id = s.user_id
  where u.email = 'you@example.com'     -- 여기를 바꾸세요: 회원 이메일
    and s.kind = 'earn'
  order by s.created_at desc
  limit 1
);
