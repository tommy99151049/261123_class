/* =========================================================
   MELLOW BEAN — favorites.js (메인·마이페이지 공통 찜 기능)
   - 로그인한 회원의 찜 목록을 Supabase favorites 표에서 불러옴
   - ♡ 버튼 만들기: createHeart(menuId, 'card' | 'modal')
   - 찜/해제하면 화면의 같은 메뉴 ♡ 버튼이 모두 함께 바뀜
   ========================================================= */

(() => {
  const auth = window.MellowAuth;
  const client = auth && auth.client;

  const ids = new Set();        // 찜한 메뉴 id 모음
  const listeners = new Set();  // 찜 목록이 바뀌면 알려줄 곳 (마이페이지 등)
  let userId = null;

  const HEART_PATH =
    'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z';

  /* ---------- 화면의 ♡ 버튼 상태 맞추기 ---------- */
  function updateButtons() {
    document.querySelectorAll('[data-fav-id]').forEach((btn) => {
      const on = ids.has(Number(btn.dataset.favId));
      btn.setAttribute('aria-pressed', String(on));
      btn.setAttribute('aria-label', on ? '찜 해제' : '찜하기');
      const text = btn.querySelector('.fav-btn__text');
      if (text) text.textContent = on ? '찜했어요' : '찜하기';
    });
  }

  function emit() {
    updateButtons();
    listeners.forEach((fn) => fn(ids));
  }

  /* ---------- 찜 목록 불러오기 ---------- */
  async function load(session) {
    const nextUser = (session && session.user && session.user.id) || null;
    if (nextUser === userId && nextUser !== null) return; // 같은 회원이면 다시 안 불러옴
    userId = nextUser;
    ids.clear();

    if (userId) {
      const { data, error } = await client.from('favorites').select('menu_id');
      if (error) {
        console.warn('[MELLOW BEAN] 찜 목록을 불러오지 못했습니다.', error);
      } else {
        data.forEach((row) => ids.add(Number(row.menu_id)));
      }
    }
    emit();
  }

  /* ---------- 찜 / 해제 ---------- */
  async function toggle(menuId) {
    menuId = Number(menuId);
    const wasOn = ids.has(menuId);

    // 먼저 화면부터 바꾸고(빠르게 느껴지도록), 실패하면 되돌림
    if (wasOn) ids.delete(menuId); else ids.add(menuId);
    emit();

    const { error } = wasOn
      ? await client.from('favorites').delete().eq('user_id', userId).eq('menu_id', menuId)
      : await client.from('favorites').insert({ user_id: userId, menu_id: menuId });

    if (error) {
      if (wasOn) ids.add(menuId); else ids.delete(menuId);
      emit();
      throw error;
    }
    return !wasOn;
  }

  async function handleClick(e) {
    e.preventDefault();
    e.stopPropagation(); // 카드(팝업 열기)까지 눌리지 않게
    const btn = e.currentTarget;

    if (!client) return;
    if (!userId) {
      if (confirm('로그인하면 마음에 드는 메뉴를 찜할 수 있어요.\n로그인 페이지로 이동할까요?')) {
        location.href = '로그인.html';
      }
      return;
    }

    btn.disabled = true;
    try {
      await toggle(btn.dataset.favId);
    } catch (error) {
      alert(auth.translateError(error));
    } finally {
      btn.disabled = false;
    }
  }

  /* ---------- ♡ 버튼 만들기 ---------- */
  function createHeart(menuId, variant = 'card') {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `fav-btn fav-btn--${variant}`;
    btn.dataset.favId = String(menuId);

    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute('d', HEART_PATH);
    svg.appendChild(path);
    btn.appendChild(svg);

    if (variant === 'modal') {
      const text = document.createElement('span');
      text.className = 'fav-btn__text';
      btn.appendChild(text);
    }

    const on = ids.has(Number(menuId));
    btn.setAttribute('aria-pressed', String(on));
    btn.setAttribute('aria-label', on ? '찜 해제' : '찜하기');
    const text = btn.querySelector('.fav-btn__text');
    if (text) text.textContent = on ? '찜했어요' : '찜하기';

    btn.addEventListener('click', handleClick);
    return btn;
  }

  /* ---------- 시작 ---------- */
  if (client) {
    client.auth.getSession().then(({ data }) => load(data.session));
    client.auth.onAuthStateChange((_event, session) => {
      // 콜백 안에서 바로 Supabase를 다시 부르면 멈출 수 있어서 한 박자 뒤에 실행
      setTimeout(() => load(session), 0);
    });
  }

  window.MellowFavorites = {
    has: (menuId) => ids.has(Number(menuId)),
    toggle,
    createHeart,
    onChange: (fn) => listeners.add(fn),
  };
})();
