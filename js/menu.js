/* =========================================================
   MELLOW BEAN — menu.js
   1. Supabase의 menus 표에서 '보이기' 메뉴를 순서대로 읽어 오기 (메인 화면)
   2. 메뉴 카드 그리기 (한 줄 4칸, 한 페이지 12개) + 카드의 ♡ 찜 버튼
   3. 12개가 넘으면 페이지 번호 만들기
   4. 카드를 누르면 상세 팝업 열기 (팝업에도 ♡ 찜 버튼)
   ※ 카드·팝업 기능은 마이페이지에서도 쓰도록 window.MellowMenu 로 내보냄
   ========================================================= */

(() => {
  const config = window.MELLOW_CONFIG || {};
  const PAGE_SIZE = config.menusPerPage || 12;

  // 메인 화면에만 있는 요소 (마이페이지에는 없음)
  const grid = document.getElementById('menuGrid');
  const pager = document.getElementById('menuPager');
  const statusEl = document.getElementById('menuStatus');
  const section = document.getElementById('menu');

  // 팝업 (메인·마이페이지 모두 있음)
  const modal = document.getElementById('menuModal');
  const $ = (id) => document.getElementById(id);

  let menus = [];
  let currentPage = 1;
  let lastTrigger = null;

  const favorites = () => window.MellowFavorites; // 찜 기능 (없으면 ♡ 버튼 생략)

  /* ---------- 도우미 ---------- */
  const formatPrice = (price) => `${Number(price || 0).toLocaleString('ko-KR')}원`;

  const showStatus = (message, isError = false) => {
    if (!statusEl) return;
    statusEl.textContent = message;
    statusEl.hidden = !message;
    statusEl.classList.toggle('is-error', isError);
  };

  const isConfigured = () =>
    config.supabaseUrl && config.supabaseKey &&
    !config.supabaseUrl.startsWith('YOUR_') && !config.supabaseKey.startsWith('YOUR_');

  // 사진이 없거나 못 불러오면 보여줄 자리
  const createPlaceholder = (className) => {
    const box = document.createElement('div');
    box.className = className + ' menu-placeholder';
    box.textContent = 'Mellow Bean';
    return box;
  };

  const createImage = (menu, className) => {
    if (!menu.image_url) return createPlaceholder(className);
    const img = document.createElement('img');
    img.className = className;
    img.src = menu.image_url;
    img.alt = menu.image_alt || menu.name_ko || '';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.addEventListener('error', () => img.replaceWith(createPlaceholder(className)), { once: true });
    return img;
  };

  const span = (className, text) => {
    const el = document.createElement('span');
    el.className = className;
    el.textContent = text;
    return el;
  };

  /* ---------- 1. Supabase에서 메뉴 읽기 ---------- */
  async function fetchMenus() {
    const base = config.supabaseUrl.replace(/\/+$/, '');
    const query = 'select=*&is_visible=eq.true&order=sort_order.asc,id.asc';
    const headers = { apikey: config.supabaseKey };
    // 예전 방식 anon 키(eyJ...)는 Authorization 헤더도 함께 보냄
    if (config.supabaseKey.startsWith('eyJ')) {
      headers.Authorization = `Bearer ${config.supabaseKey}`;
    }

    const res = await fetch(`${base}/rest/v1/menus?${query}`, { headers });
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Supabase 응답 오류 ${res.status}: ${body}`);
    }
    return res.json();
  }

  /* ---------- 2. 메뉴 카드 ---------- */
  function createCard(menu, indexOnPage = 0) {
    const li = document.createElement('li');
    li.className = 'menu-item';
    li.style.setProperty('--i', indexOnPage);

    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'menu-card';
    card.setAttribute('aria-haspopup', 'dialog');
    card.setAttribute('aria-label', `${menu.name_ko} 자세히 보기`);

    const imageWrap = document.createElement('div');
    imageWrap.className = 'menu-card__image';
    imageWrap.appendChild(createImage(menu, 'menu-card__img'));

    const body = document.createElement('div');
    body.className = 'menu-card__body';
    body.appendChild(span('menu-card__name', menu.name_ko));
    if (menu.name_en) body.appendChild(span('menu-card__en', menu.name_en));
    if (menu.description) body.appendChild(span('menu-card__desc', menu.description));
    body.appendChild(span('menu-card__price', formatPrice(menu.price)));

    card.append(imageWrap, body);
    card.addEventListener('click', () => openModal(menu, card));
    li.appendChild(card);

    // ♡ 찜 버튼 (카드 버튼 안에 버튼을 넣을 수 없어서 카드 옆에 겹쳐 올림)
    if (favorites()) li.appendChild(favorites().createHeart(menu.id, 'card'));

    return li;
  }

  function renderPage(page, { scroll = false } = {}) {
    const totalPages = Math.max(1, Math.ceil(menus.length / PAGE_SIZE));
    currentPage = Math.min(Math.max(1, page), totalPages);

    const start = (currentPage - 1) * PAGE_SIZE;
    const pageMenus = menus.slice(start, start + PAGE_SIZE);

    grid.replaceChildren(...pageMenus.map((menu, i) => createCard(menu, i)));
    renderPager(totalPages);

    if (scroll) {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      section.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }
  }

  /* ---------- 3. 페이지 번호 ---------- */
  function renderPager(totalPages) {
    if (totalPages <= 1) {
      pager.hidden = true;
      pager.replaceChildren();
      return;
    }

    const makeButton = (label, page, { current = false, disabled = false, ariaLabel } = {}) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'menu-pager__btn';
      btn.textContent = label;
      btn.disabled = disabled;
      if (ariaLabel) btn.setAttribute('aria-label', ariaLabel);
      if (current) btn.setAttribute('aria-current', 'page');
      btn.addEventListener('click', () => {
        if (!current) renderPage(page, { scroll: true });
      });
      return btn;
    };

    const buttons = [
      makeButton('‹', currentPage - 1, { disabled: currentPage === 1, ariaLabel: '이전 페이지' }),
    ];
    for (let p = 1; p <= totalPages; p++) {
      buttons.push(makeButton(String(p), p, { current: p === currentPage, ariaLabel: `${p}페이지` }));
    }
    buttons.push(
      makeButton('›', currentPage + 1, { disabled: currentPage === totalPages, ariaLabel: '다음 페이지' })
    );

    pager.replaceChildren(...buttons);
    pager.hidden = false;
  }

  /* ---------- 4. 상세 팝업 ---------- */
  function openModal(menu, trigger) {
    if (!modal) return;
    lastTrigger = trigger || null;

    const modalImg = createImage(menu, 'menu-modal__img');
    if (modalImg.tagName === 'IMG') modalImg.loading = 'eager'; // 팝업 사진은 바로 불러오기
    $('menuModalImage').replaceChildren(modalImg);
    $('menuModalEn').textContent = menu.name_en || '';
    $('menuModalEn').hidden = !menu.name_en;
    $('menuModalName').textContent = menu.name_ko;
    $('menuModalDesc').textContent = menu.description || '';
    $('menuModalDesc').hidden = !menu.description;
    $('menuModalDetail').textContent = menu.detail || '';
    $('menuModalDetail').hidden = !menu.detail;
    $('menuModalPrice').textContent = formatPrice(menu.price);

    const favBox = $('menuModalFav');
    if (favBox) {
      favBox.replaceChildren(...(favorites() ? [favorites().createHeart(menu.id, 'modal')] : []));
    }

    document.documentElement.classList.add('modal-open');
    if (typeof modal.showModal === 'function') {
      modal.showModal();
    } else {
      modal.setAttribute('open', '');
    }
    modal.scrollTop = 0;
  }

  function closeModal() {
    if (typeof modal.close === 'function') {
      modal.close();
    } else {
      modal.removeAttribute('open');
      handleClosed();
    }
  }

  function handleClosed() {
    document.documentElement.classList.remove('modal-open');
    if (lastTrigger && document.contains(lastTrigger)) lastTrigger.focus();
  }

  if (modal) {
    $('menuModalClose').addEventListener('click', closeModal);
    modal.addEventListener('close', handleClosed);
    // 팝업 바깥(어두운 배경)을 누르면 닫기
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });
  }

  /* ---------- 마이페이지 등에서 쓰도록 내보내기 ---------- */
  window.MellowMenu = { createCard, openModal, formatPrice, createImage };

  /* ---------- 시작 (메인 화면에서만) ---------- */
  async function init() {
    if (!isConfigured()) {
      showStatus('메뉴 준비 중입니다. (js/config.js에 Supabase 주소와 키를 넣어주세요)', true);
      console.warn('[MELLOW BEAN] js/config.js에 supabaseUrl, supabaseKey를 입력하세요.');
      return;
    }

    try {
      menus = await fetchMenus();
      if (menus.length === 0) {
        showStatus('준비된 메뉴가 없습니다.');
        return;
      }
      showStatus('');
      renderPage(1);
    } catch (err) {
      console.error('[MELLOW BEAN] 메뉴를 불러오지 못했습니다.', err);
      showStatus('메뉴를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.', true);
    }
  }

  if (grid) init();
})();
