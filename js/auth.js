/* =========================================================
   MELLOW BEAN — auth.js (모든 페이지 공통)
   1. Supabase 로그인 도구 준비 (window.MellowAuth)
   2. 오류 문구를 한글로 바꾸기
   3. 메인 화면 오른쪽 위 로그인 / 로그아웃 버튼 바꾸기
   4. 비밀번호 '보기' 버튼
   ========================================================= */

(() => {
  const config = window.MELLOW_CONFIG || {};

  /* ---------- 1. Supabase 연결 ---------- */
  const isConfigured =
    config.supabaseUrl && config.supabaseKey &&
    !config.supabaseUrl.startsWith('YOUR_') && !config.supabaseKey.startsWith('YOUR_');

  let client = null;
  if (isConfigured && window.supabase && typeof window.supabase.createClient === 'function') {
    client = window.supabase.createClient(config.supabaseUrl, config.supabaseKey, {
      auth: {
        persistSession: true,     // 브라우저를 껐다 켜도 로그인 유지
        autoRefreshToken: true,   // 로그인 유효기간 자동 연장
        detectSessionInUrl: true, // 인증 메일 링크로 돌아왔을 때 자동 로그인
      },
    });
  } else {
    console.warn('[MELLOW BEAN] Supabase 로그인 도구를 준비하지 못했습니다. (config.js 또는 인터넷 연결 확인)');
  }

  /* ---------- 2. 오류 문구 한글화 ---------- */
  const ERROR_MESSAGES = [
    ['invalid login credentials', '이메일 또는 비밀번호가 올바르지 않습니다.'],
    ['email not confirmed', '이메일 인증이 아직 완료되지 않았어요. 가입할 때 받은 메일의 인증 링크를 눌러 주세요.'],
    ['user already registered', '이미 가입된 이메일입니다. 로그인해 주세요.'],
    ['already been registered', '이미 가입된 이메일입니다. 로그인해 주세요.'],
    ['password should be at least', '비밀번호가 너무 짧습니다.'],
    ['weak password', '비밀번호가 너무 쉬워요. 영문, 숫자를 섞어 더 길게 만들어 주세요.'],
    ['email rate limit', '인증 메일 발송 한도를 넘었어요. 잠시 후 다시 시도해 주세요.'],
    ['not authorized', '이 이메일로는 인증 메일을 보낼 수 없어요. (Supabase 기본 메일은 프로젝트 팀원 이메일로만 발송됩니다)'],
    ['error sending', '인증 메일을 보내지 못했어요. 잠시 후 다시 시도해 주세요.'],
    ['rate limit', '요청이 너무 많아요. 잠시 후 다시 시도해 주세요.'],
    ['invalid format', '이메일 형식이 올바르지 않습니다.'],
    ['signups not allowed', '지금은 회원가입을 받지 않고 있어요.'],
    ['provider is not enabled', '이 소셜 로그인은 아직 준비되지 않았어요. (Supabase에서 켜야 합니다)'],
    ['unsupported provider', '이 소셜 로그인은 아직 준비되지 않았어요. (Supabase에서 켜야 합니다)'],
    ['should be different from the old', '지금 쓰는 비밀번호와 다른 비밀번호로 바꿔 주세요.'],
    ['maximum allowed size', '사진은 2MB 이하만 올릴 수 있어요.'],
    ['payload too large', '사진은 2MB 이하만 올릴 수 있어요.'],
    ['mime type', 'jpg, png, webp 사진만 올릴 수 있어요.'],
    ['bucket not found', '사진 저장소가 아직 준비되지 않았어요. (sql/04_mypage_setup.sql 실행 필요)'],
    ['could not find the table', '마이페이지 준비가 아직 안 됐어요. (sql/04_mypage_setup.sql 실행 필요)'],
    ['could not find the function', '마이페이지 준비가 아직 안 됐어요. (sql/04_mypage_setup.sql 실행 필요)'],
    ['does not exist', '마이페이지 준비가 아직 안 됐어요. (sql/04_mypage_setup.sql 실행 필요)'],
    ['permission denied', '권한이 없어요. (sql/04_mypage_setup.sql 실행 필요)'],
    ['failed to fetch', '서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.'],
    ['network', '서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.'],
  ];

  function translateError(error) {
    const raw = (error && (error.message || String(error))) || '';
    const lower = raw.toLowerCase();
    const found = ERROR_MESSAGES.find(([key]) => lower.includes(key));
    return found ? found[1] : `문제가 생겼어요. 잠시 후 다시 시도해 주세요. (${raw})`;
  }

  // 화면에 보여줄 이름
  //   마이페이지에서 바꾼 이름(mb_name) → 가입할 때 이름 / 카카오·구글 이름 → 이메일 앞부분
  //   (카카오·구글은 로그인할 때마다 name 을 덮어쓰므로, 직접 바꾼 이름은 mb_name 에 따로 저장)
  function displayName(user) {
    if (!user) return '';
    const meta = user.user_metadata || {};
    return meta.mb_name || meta.name || meta.full_name || meta.nickname || meta.preferred_username
      || (user.email || '').split('@')[0] || '회원';
  }

  // 프로필 사진 주소: 직접 올린 사진(mb_avatar) → 카카오·구글 사진 → 없음(null)
  function avatarUrl(user) {
    if (!user) return null;
    const meta = user.user_metadata || {};
    return meta.mb_avatar || meta.avatar_url || meta.picture || null;
  }

  // 가입 방식: 'email' | 'kakao' | 'google' ...
  function providerOf(user) {
    return (user && user.app_metadata && user.app_metadata.provider) || 'email';
  }

  // 프로필 사진 동그라미 채우기 (사진이 없으면 이름 첫 글자)
  function fillAvatar(el, user) {
    const url = avatarUrl(user);
    const initial = (displayName(user).trim()[0] || 'M').toUpperCase();
    el.replaceChildren();
    if (url) {
      const img = document.createElement('img');
      img.src = url;
      img.alt = '';
      img.referrerPolicy = 'no-referrer'; // 구글 프로필 사진이 막히지 않게
      img.addEventListener('error', () => { el.textContent = initial; }, { once: true });
      el.appendChild(img);
    } else {
      el.textContent = initial;
    }
  }

  /* ---------- 3. 메인 화면 로그인 버튼 ---------- */
  function renderHeader(session) {
    const area = document.getElementById('authArea');
    if (!area) return;

    if (session && session.user) {
      const name = document.createElement('span');
      name.className = 'header__auth-name';
      name.textContent = `${displayName(session.user)}님`;

      const mypage = document.createElement('a');
      mypage.href = '마이페이지.html';
      mypage.className = 'header__auth-btn';
      mypage.textContent = '마이페이지';

      const logout = document.createElement('button');
      logout.type = 'button';
      logout.className = 'header__auth-btn';
      logout.textContent = '로그아웃';
      logout.addEventListener('click', async () => {
        logout.disabled = true;
        await client.auth.signOut();
        renderHeader(null);
      });

      area.replaceChildren(name, mypage, logout);
    } else {
      const login = document.createElement('a');
      login.href = '로그인.html';
      login.className = 'header__auth-btn';
      login.textContent = '로그인';
      area.replaceChildren(login);
    }
  }

  if (client) {
    client.auth.getSession().then(({ data }) => renderHeader(data.session));
    client.auth.onAuthStateChange((_event, session) => renderHeader(session));
  }

  /* ---------- 4. 비밀번호 보기 / 숨기기 ---------- */
  document.querySelectorAll('[data-toggle-password]').forEach((btn) => {
    const input = document.getElementById(btn.dataset.togglePassword);
    if (!input) return;
    btn.addEventListener('click', () => {
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.textContent = show ? '숨기기' : '보기';
      btn.setAttribute('aria-label', show ? '비밀번호 숨기기' : '비밀번호 보기');
      btn.setAttribute('aria-pressed', String(show));
    });
  });

  /* ---------- 폼 공통 도우미 (로그인·회원가입 페이지에서 사용) ---------- */
  function showMessage(el, text, type = 'error') {
    el.textContent = text;
    el.hidden = !text;
    el.classList.toggle('is-success', type === 'success');
  }

  function setLoading(button, loading, loadingText) {
    if (!button.dataset.label) button.dataset.label = button.textContent;
    button.disabled = loading;
    button.textContent = loading ? loadingText : button.dataset.label;
  }

  window.MellowAuth = {
    client, translateError, displayName, avatarUrl, providerOf, fillAvatar, showMessage, setLoading,
  };
})();
