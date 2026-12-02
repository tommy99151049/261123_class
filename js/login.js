/* =========================================================
   MELLOW BEAN — login.js (로그인.html 전용)
   이메일 + 비밀번호로 로그인 → 성공하면 메인 페이지로 이동
   ========================================================= */

(() => {
  const { client, translateError, showMessage, setLoading } = window.MellowAuth;

  const form = document.getElementById('loginForm');
  const email = document.getElementById('email');
  const password = document.getElementById('password');
  const message = document.getElementById('formMessage');
  const submit = form.querySelector('button[type="submit"]');

  if (!client) {
    showMessage(message, '로그인 서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.');
    submit.disabled = true;
    return;
  }

  // 이미 로그인한 상태라면 바로 메인으로
  client.auth.getSession().then(({ data }) => {
    if (data.session) location.replace('index.html');
  });

  // 입력을 고치면 빨간 표시 지우기
  [email, password].forEach((input) =>
    input.addEventListener('input', () => input.removeAttribute('aria-invalid'))
  );

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    showMessage(message, '');

    // 1) 입력 확인
    if (!email.value.trim() || !email.checkValidity()) {
      email.setAttribute('aria-invalid', 'true');
      showMessage(message, '이메일을 정확히 입력해 주세요.');
      email.focus();
      return;
    }
    if (!password.value) {
      password.setAttribute('aria-invalid', 'true');
      showMessage(message, '비밀번호를 입력해 주세요.');
      password.focus();
      return;
    }

    // 2) Supabase 로그인
    setLoading(submit, true, '로그인 중…');
    const { error } = await client.auth.signInWithPassword({
      email: email.value.trim(),
      password: password.value,
    });

    if (error) {
      setLoading(submit, false);
      showMessage(message, translateError(error));
      password.value = '';
      password.focus();
      return;
    }

    // 3) 성공 → 메인 페이지로
    location.href = 'index.html';
  });

  /* ---------- 소셜 로그인 (카카오 · 구글 · 네이버) ---------- */
  // Supabase가 기본 지원하는 것: kakao, google
  // 네이버는 Supabase 기본 지원이 아니라 아직 '준비 중'
  const SUPPORTED = ['kakao', 'google'];
  const PROVIDER_NAMES = { kakao: '카카오', google: '구글', naver: '네이버' };

  // Supabase 공개 설정에서 켜져 있는 로그인 방식 확인
  // true: 켜짐 / false: 꺼짐 / null: 확인 실패(그냥 진행)
  async function isProviderEnabled(provider) {
    const config = window.MELLOW_CONFIG;
    try {
      const res = await fetch(`${config.supabaseUrl.replace(/\/+$/, '')}/auth/v1/settings`, {
        headers: { apikey: config.supabaseKey },
      });
      if (!res.ok) return null;
      const settings = await res.json();
      return Boolean(settings.external && settings.external[provider]);
    } catch {
      return null;
    }
  }

  document.querySelectorAll('[data-provider]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const provider = btn.dataset.provider;
      const label = PROVIDER_NAMES[provider] || provider;

      if (!SUPPORTED.includes(provider)) {
        showMessage(message, `${label} 로그인은 준비 중이에요. 이메일 또는 카카오·구글로 로그인해 주세요.`);
        return;
      }

      // 소셜 로그인은 로그인 후 사이트로 '돌아올 주소'가 필요해서 파일(file://)로 열면 동작하지 않음
      if (location.protocol === 'file:') {
        showMessage(message, '소셜 로그인은 http:// 주소에서 열어야 동작해요. (VS Code의 Live Server 등으로 열어 주세요)');
        return;
      }

      showMessage(message, '');
      btn.disabled = true;

      // Supabase에서 이 소셜 로그인이 켜져 있는지 먼저 확인 (꺼져 있으면 영어 오류 화면으로 넘어가지 않게)
      if ((await isProviderEnabled(provider)) === false) {
        btn.disabled = false;
        showMessage(message, `${label} 로그인이 아직 준비되지 않았어요. (Supabase → Authentication → Providers에서 ${label}를 켜야 합니다)`);
        return;
      }

      // 카카오/구글 로그인 화면으로 이동 → 로그인 후 메인 페이지로 돌아옴
      const { error } = await client.auth.signInWithOAuth({
        provider,
        options: { redirectTo: new URL('index.html', location.href).href },
      });

      if (error) {
        btn.disabled = false;
        showMessage(message, translateError(error));
      }
    });
  });
})();
