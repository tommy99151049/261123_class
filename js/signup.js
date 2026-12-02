/* =========================================================
   MELLOW BEAN — signup.js (회원가입.html 전용)
   이름 + 이메일 + 비밀번호로 가입
   - Supabase '이메일 인증'이 꺼져 있으면: 가입 즉시 로그인 → 메인으로
   - 켜져 있으면: 인증 메일 안내 화면 → 메일 링크 클릭 후 로그인
   ========================================================= */

(() => {
  const { client, translateError, showMessage, setLoading } = window.MellowAuth;

  const MIN_PASSWORD = 8;

  const form = document.getElementById('signupForm');
  const nameInput = document.getElementById('name');
  const email = document.getElementById('email');
  const password = document.getElementById('password');
  const passwordConfirm = document.getElementById('passwordConfirm');
  const message = document.getElementById('formMessage');
  const submit = form.querySelector('button[type="submit"]');
  const done = document.getElementById('signupDone');
  const doneEmail = document.getElementById('signupDoneEmail');

  if (!client) {
    showMessage(message, '회원가입 서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.');
    submit.disabled = true;
    return;
  }

  // 이미 로그인한 상태라면 바로 메인으로
  client.auth.getSession().then(({ data }) => {
    if (data.session) location.replace('index.html');
  });

  [nameInput, email, password, passwordConfirm].forEach((input) =>
    input.addEventListener('input', () => input.removeAttribute('aria-invalid'))
  );

  const fail = (input, text) => {
    input.setAttribute('aria-invalid', 'true');
    showMessage(message, text);
    input.focus();
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    showMessage(message, '');

    // 1) 입력 확인
    const name = nameInput.value.trim();
    if (!name) return fail(nameInput, '이름(닉네임)을 입력해 주세요.');
    if (name.length > 20) return fail(nameInput, '이름은 20자 이하로 입력해 주세요.');
    if (!email.value.trim() || !email.checkValidity()) return fail(email, '이메일을 정확히 입력해 주세요.');
    if (password.value.length < MIN_PASSWORD) return fail(password, `비밀번호는 ${MIN_PASSWORD}자 이상으로 만들어 주세요.`);
    if (password.value !== passwordConfirm.value) return fail(passwordConfirm, '비밀번호 확인이 일치하지 않습니다.');

    // 2) Supabase 회원가입
    setLoading(submit, true, '가입하는 중…');
    const { data, error } = await client.auth.signUp({
      email: email.value.trim(),
      password: password.value,
      options: { data: { name } }, // 이름은 회원 정보(user_metadata)에 저장
    });
    setLoading(submit, false);

    if (error) {
      showMessage(message, translateError(error));
      return;
    }

    // 이메일 인증이 켜져 있을 때, 이미 가입된 이메일이면 오류 대신 빈 정보가 옴
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return fail(email, '이미 가입된 이메일입니다. 로그인해 주세요.');
    }

    // 3-A) 이메일 인증이 꺼져 있음 → 바로 로그인됨 → 메인으로
    if (data.session) {
      location.href = 'index.html';
      return;
    }

    // 3-B) 이메일 인증이 켜져 있음 → 안내 화면
    form.hidden = true;
    doneEmail.textContent = email.value.trim();
    done.hidden = false;
    done.focus();
  });
})();
