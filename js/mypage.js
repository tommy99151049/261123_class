/* =========================================================
   MELLOW BEAN — mypage.js (마이페이지.html 전용)
   1. 로그인 확인 (안 했으면 로그인 페이지로)
   2. 프로필 (사진·이름·이메일·가입일·가입 방식)
   3. 탭 전환 (#favorites / #stamps / #profile)
   4. 찜한 메뉴
   5. 스탬프 (10개 = 음료 1잔)
   6. 내 정보 수정 (사진·이름·비밀번호)
   7. 로그아웃 · 회원 탈퇴
   ========================================================= */

(() => {
  const {
    client, translateError, displayName, providerOf, fillAvatar, showMessage, setLoading,
  } = window.MellowAuth;
  const Menu = window.MellowMenu;
  const Fav = window.MellowFavorites;

  const STAMPS_PER_REWARD = 10;
  const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
  const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
  const TABS = ['favorites', 'stamps', 'profile'];
  const PROVIDER_LABELS = { email: '이메일 가입', kakao: '카카오 로그인', google: '구글 로그인' };

  const $ = (id) => document.getElementById(id);
  let user = null;
  let favRows = []; // favorites + menus 로 불러온 줄 (찜 해제해도 다시 찜하면 보이도록 보관)

  /* ---------- 1. 로그인 확인 ---------- */
  async function start() {
    if (!client) {
      $('mypageLoading').textContent = '로그인 서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.';
      return;
    }
    const { data } = await client.auth.getSession();
    if (!data.session) {
      location.replace('로그인.html');
      return;
    }
    user = data.session.user;

    $('mypageLoading').hidden = true;
    $('mypage').hidden = false;

    renderProfile();
    setupTabs();
    setupProfileForms();
    setupAccount();
    loadFavorites();
    loadStamps();

    // 다른 탭에서 로그아웃하면 이 페이지도 나가기
    client.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session) location.replace('index.html');
      else if (event === 'USER_UPDATED') { user = session.user; renderProfile(); }
    });
  }

  /* ---------- 2. 프로필 ---------- */
  function renderProfile() {
    fillAvatar($('profileAvatar'), user);
    fillAvatar($('avatarPreview'), user);
    $('profileName').textContent = `${displayName(user)}님`;
    $('profileEmail').textContent = user.email || '';
    $('emailReadonly').textContent = user.email || '(이메일 없음)';

    const provider = providerOf(user);
    $('profileProvider').textContent = PROVIDER_LABELS[provider] || provider;

    const joined = new Date(user.created_at);
    $('profileJoined').textContent = Number.isNaN(joined.getTime())
      ? ''
      : `${joined.getFullYear()}년 ${joined.getMonth() + 1}월 가입`;

    const nameInput = $('nameInput');
    if (document.activeElement !== nameInput) nameInput.value = displayName(user);

    // 비밀번호 변경은 이메일 가입자만
    const isEmail = provider === 'email';
    $('passwordFields').hidden = !isEmail;
    $('passwordSocial').hidden = isEmail;
    if (!isEmail) {
      const label = provider === 'kakao' ? '카카오' : provider === 'google' ? '구글' : '소셜';
      $('passwordSocial').textContent =
        `${label} 계정으로 로그인 중이라 멜로우빈 비밀번호가 따로 없어요. 비밀번호는 ${label}에서 관리됩니다.`;
    }
  }

  /* ---------- 3. 탭 ---------- */
  function setupTabs() {
    const show = () => {
      const name = location.hash.replace('#', '');
      const tab = TABS.includes(name) ? name : 'favorites';
      document.querySelectorAll('[data-tab]').forEach((a) => {
        if (a.dataset.tab === tab) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      });
      document.querySelectorAll('[data-panel]').forEach((panel) => {
        panel.hidden = panel.dataset.panel !== tab;
      });
    };
    window.addEventListener('hashchange', show);
    show();
  }

  /* ---------- 4. 찜한 메뉴 ---------- */
  async function loadFavorites() {
    const status = $('favStatus');
    showStatus(status, '찜한 메뉴를 불러오는 중…');

    const { data, error } = await client
      .from('favorites')
      .select('menu_id, created_at, menu:menus(*)')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('[MELLOW BEAN] 찜 목록 오류', error);
      showStatus(status, translateError(error), true);
      return;
    }
    showStatus(status, '');
    favRows = data || [];
    renderFavorites();
    if (Fav) Fav.onChange(renderFavorites);
  }

  function renderFavorites() {
    const rows = favRows.filter((row) => !Fav || Fav.has(row.menu_id));
    $('favCount').textContent = String(rows.length);
    $('favEmpty').hidden = rows.length > 0;

    const items = rows.map((row, i) => (row.menu ? Menu.createCard(row.menu, i) : createUnavailableCard(row, i)));
    $('favGrid').replaceChildren(...items);
  }

  // 숨김 처리된(판매 중지) 메뉴는 내용을 볼 수 없어서 흐린 카드로
  function createUnavailableCard(row, i) {
    const li = document.createElement('li');
    li.className = 'menu-item';
    li.style.setProperty('--i', i);

    const card = document.createElement('div');
    card.className = 'menu-card is-unavailable';

    const image = document.createElement('div');
    image.className = 'menu-card__image';
    const ph = document.createElement('div');
    ph.className = 'menu-card__img menu-placeholder';
    ph.textContent = 'Mellow Bean';
    image.appendChild(ph);

    const body = document.createElement('div');
    body.className = 'menu-card__body';
    const name = document.createElement('span');
    name.className = 'menu-card__name';
    name.textContent = '지금은 판매하지 않는 메뉴';
    const desc = document.createElement('span');
    desc.className = 'menu-card__desc';
    desc.textContent = '다시 판매하면 이곳에 보여 드릴게요. ♥를 눌러 찜을 지울 수 있어요.';
    body.append(name, desc);

    card.append(image, body);
    li.appendChild(card);
    if (Fav) li.appendChild(Fav.createHeart(row.menu_id, 'card'));
    return li;
  }

  /* ---------- 5. 스탬프 ---------- */
  async function loadStamps() {
    const status = $('stampStatus');
    const { data, error } = await client
      .from('stamps')
      .select('id, kind, menu_name, created_at')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('[MELLOW BEAN] 스탬프 오류', error);
      showStatus(status, translateError(error), true);
      renderStampCard(0, 0, 0);
      return;
    }

    const rows = data || [];
    const earned = rows.filter((r) => r.kind === 'earn').length;
    const redeemed = rows.filter((r) => r.kind === 'redeem').length;
    const current = Math.max(0, earned - redeemed * STAMPS_PER_REWARD);

    renderStampCard(current, earned, redeemed);
    renderStampHistory(rows);
  }

  function renderStampCard(current, earned, redeemed) {
    const filled = Math.min(current, STAMPS_PER_REWARD);
    const grid = $('stampGrid');
    const cells = [];
    for (let i = 1; i <= STAMPS_PER_REWARD; i++) {
      const li = document.createElement('li');
      li.className = 'stamp' + (i <= filled ? ' is-filled' : '') + (i === STAMPS_PER_REWARD ? ' is-reward' : '');
      li.setAttribute('aria-label', `${i}번째 칸 ${i <= filled ? '적립' : '비어 있음'}`);
      if (i <= filled) {
        li.innerHTML =
          '<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="12" rx="6.5" ry="9" transform="rotate(30 12 12)"/><path d="M8.6 6.2c3.2 2.6 3.6 9 6.8 11.6"/></svg>';
      } else if (i === STAMPS_PER_REWARD) {
        li.textContent = 'FREE';
      } else {
        li.textContent = String(i);
      }
      cells.push(li);
    }
    grid.replaceChildren(...cells);

    const rewards = Math.floor(current / STAMPS_PER_REWARD);
    $('stampMsg').textContent = rewards > 0
      ? `무료 음료 ${rewards}잔을 받을 수 있어요! 매장에서 말씀해 주세요 ☕`
      : `무료 음료까지 ${STAMPS_PER_REWARD - current}개 남았어요`;
    $('stampTotal').textContent = String(earned);
    $('stampRedeemed').textContent = String(redeemed);
    $('stampCount').textContent = String(current);
  }

  function renderStampHistory(rows) {
    $('stampEmpty').hidden = rows.length > 0;
    const items = rows.map((row) => {
      const li = document.createElement('li');
      li.className = 'stamp-history__item' + (row.kind === 'redeem' ? ' is-redeem' : '');

      const left = document.createElement('div');
      const date = document.createElement('span');
      date.className = 'stamp-history__date';
      const d = new Date(row.created_at);
      date.textContent = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
      const name = document.createElement('span');
      name.className = 'stamp-history__name';
      name.textContent = row.kind === 'redeem' ? '무료 음료 쿠폰 사용' : (row.menu_name || '스탬프 적립');
      left.append(date, name);

      const amount = document.createElement('span');
      amount.className = 'stamp-history__amount';
      amount.textContent = row.kind === 'redeem' ? `−${STAMPS_PER_REWARD}` : '+1';

      li.append(left, amount);
      return li;
    });
    $('stampHistory').replaceChildren(...items);
  }

  /* ---------- 6. 내 정보 수정 ---------- */
  function setupProfileForms() {
    const avatarPath = () => `${user.id}/avatar`;

    // 사진 바꾸기
    $('avatarInput').addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      const msg = $('avatarMessage');
      if (!file) return;
      if (!AVATAR_TYPES.includes(file.type)) return showMessage(msg, 'jpg, png, webp 사진만 올릴 수 있어요.');
      if (file.size > AVATAR_MAX_BYTES) return showMessage(msg, '사진은 2MB 이하만 올릴 수 있어요.');

      showMessage(msg, '사진을 올리는 중…', 'success');
      const { error: upErr } = await client.storage
        .from('avatars')
        .upload(avatarPath(), file, { upsert: true, contentType: file.type, cacheControl: '3600' });
      if (upErr) return showMessage(msg, translateError(upErr));

      const { data } = client.storage.from('avatars').getPublicUrl(avatarPath());
      const url = `${data.publicUrl}?v=${Date.now()}`; // 바뀐 사진이 바로 보이도록
      const { data: updated, error } = await client.auth.updateUser({ data: { mb_avatar: url } });
      if (error) return showMessage(msg, translateError(error));

      user = updated.user;
      renderProfile();
      showMessage(msg, '프로필 사진을 바꿨어요.', 'success');
    });

    // 사진 삭제 (직접 올린 사진만 지움 → 카카오·구글 사진 또는 이름 첫 글자로 돌아감)
    $('avatarRemove').addEventListener('click', async () => {
      const msg = $('avatarMessage');
      if (!(user.user_metadata || {}).mb_avatar) {
        return showMessage(msg, '직접 올린 사진이 없어요.');
      }
      await client.storage.from('avatars').remove([avatarPath()]);
      const { data, error } = await client.auth.updateUser({ data: { mb_avatar: null } });
      if (error) return showMessage(msg, translateError(error));
      user = data.user;
      renderProfile();
      showMessage(msg, '프로필 사진을 지웠어요.', 'success');
    });

    // 이름 바꾸기
    $('nameForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = $('nameInput');
      const msg = $('nameMessage');
      const button = e.target.querySelector('button[type="submit"]');
      const name = input.value.trim();
      if (!name) return showMessage(msg, '이름(닉네임)을 입력해 주세요.');
      if (name.length > 20) return showMessage(msg, '이름은 20자 이하로 입력해 주세요.');

      setLoading(button, true, '저장 중…');
      const { data, error } = await client.auth.updateUser({ data: { mb_name: name } });
      setLoading(button, false);
      if (error) return showMessage(msg, translateError(error));
      user = data.user;
      renderProfile();
      showMessage(msg, '이름을 바꿨어요.', 'success');
    });

    // 비밀번호 바꾸기 (이메일 가입자만)
    $('passwordForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const pw = $('newPassword');
      const pw2 = $('newPasswordConfirm');
      const msg = $('passwordMessage');
      const button = e.target.querySelector('button[type="submit"]');
      if (pw.value.length < 8) return showMessage(msg, '비밀번호는 8자 이상으로 만들어 주세요.');
      if (pw.value !== pw2.value) return showMessage(msg, '비밀번호 확인이 일치하지 않습니다.');

      setLoading(button, true, '바꾸는 중…');
      const { error } = await client.auth.updateUser({ password: pw.value });
      setLoading(button, false);
      if (error) return showMessage(msg, translateError(error));
      pw.value = '';
      pw2.value = '';
      showMessage(msg, '비밀번호를 바꿨어요. 다음 로그인부터 새 비밀번호를 쓰세요.', 'success');
    });
  }

  /* ---------- 7. 로그아웃 · 회원 탈퇴 ---------- */
  function setupAccount() {
    $('logoutBtn').addEventListener('click', async () => {
      await client.auth.signOut();
      location.replace('index.html');
    });

    const dialog = $('withdrawDialog');
    $('withdrawBtn').addEventListener('click', () => {
      document.documentElement.classList.add('modal-open');
      dialog.showModal();
    });

    dialog.addEventListener('close', async () => {
      document.documentElement.classList.remove('modal-open');
      if (dialog.returnValue !== 'confirm') return;

      // 1) 프로필 사진 먼저 지우기 (없어도 괜찮음)
      await client.storage.from('avatars').remove([`${user.id}/avatar`]);

      // 2) 계정 삭제 (찜·스탬프는 자동으로 함께 삭제)
      const { error } = await client.rpc('delete_my_account');
      if (error) {
        alert(`탈퇴하지 못했어요. ${translateError(error)}`);
        return;
      }

      await client.auth.signOut({ scope: 'local' });
      alert('탈퇴가 완료되었어요. 그동안 멜로우빈을 이용해 주셔서 감사합니다.');
      location.replace('index.html');
    });
  }

  /* ---------- 도우미 ---------- */
  function showStatus(el, text, isError = false) {
    el.textContent = text;
    el.hidden = !text;
    el.classList.toggle('is-error', isError);
  }

  start();
})();
