/* =========================================================
   MELLOW BEAN — Supabase 연결 설정

   Supabase 대시보드에서 두 값을 복사해 아래에 붙여넣으세요.
   1) supabaseUrl : Project Settings → Data API → Project URL
                    예) https://abcdefghijklmnop.supabase.co
   2) supabaseKey : Project Settings → API Keys
                    → publishable 키 (sb_publishable_...) 또는 anon public 키 (eyJ...)

   ⚠️ 여기에는 '공개용' 키만 넣습니다.
      service_role 키나 secret 키(sb_secret_...)는 절대 넣지 마세요.
      이 파일은 사이트 방문자 누구나 볼 수 있습니다.
   ========================================================= */

window.MELLOW_CONFIG = {
  supabaseUrl: 'https://zbdzpfhjhokjjosuyqvf.supabase.co',
  supabaseKey: 'sb_publishable_JVN3KFmKUl8hyVOkB9PDbg__W6LFsZX',

  // 한 페이지에 보여줄 메뉴 개수 (4칸 × 3줄)
  menusPerPage: 12,
};
