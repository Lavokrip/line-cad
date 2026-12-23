/* ==========================================================================
   LINE CAD — общие скрипты
   1. Шапка (состояние при прокрутке)   5. Аккордеон «Услуги»
   2. Боковое меню                      6. Слайдер главного изображения проекта
   3. Переходы по якорям                7. Каталог: фильтры + сохранение состояния
   4. Окна-документы и баннер cookie
   ========================================================================== */
(() => {
  'use strict';

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

  const safeStorage = (area) => ({
    get(key) { try { return window[area].getItem(key); } catch (e) { return null; } },
    set(key, value) { try { window[area].setItem(key, value); } catch (e) { /* storage недоступен */ } }
  });
  const local = safeStorage('localStorage');
  const session = safeStorage('sessionStorage');

  /* ---------- 1. Шапка ---------- */
  // На главной шапка остаётся прозрачной, пока виден первый экран (hero); дальше — белый полупрозрачный фон
  const header = $('#header');
  const hero = $('.hero');
  const onScroll = () => {
    if (!header) return;
    const limit = hero ? hero.offsetHeight - header.offsetHeight : 10;
    header.classList.toggle('is-scrolled', window.scrollY > Math.max(limit, 10));
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);

  /* ---------- 2. Боковое меню ---------- */
  const menu = $('#menu');
  const toggle = $('#menuToggle');

  const isMenuOpen = () => !!menu && menu.classList.contains('is-open');

  function setMenu(open) {
    if (!menu || !toggle) return;
    menu.classList.toggle('is-open', open);
    document.documentElement.classList.toggle('is-locked', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    menu.setAttribute('aria-hidden', String(!open));
    if (open) { const first = $('.menu__list a', menu); if (first) setTimeout(() => first.focus({ preventScroll: true }), 350); }
  }

  if (menu && toggle) {
    toggle.addEventListener('click', () => setMenu(!isMenuOpen()));
    // закрыть: клик по фону за пределами панели
    menu.addEventListener('click', (e) => { if (e.target.closest('[data-menu-close]')) setMenu(false); });
    // закрыть: Esc
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isMenuOpen()) { setMenu(false); toggle.focus(); } });
  }

  /* ---------- 3. Переходы по якорям на текущей странице ---------- */
  // index.html#services из меню, когда мы уже на главной — закрываем меню и плавно скроллим к разделу.
  // С других страниц браузер сам откроет index.html и перейдёт к нужному разделу.
  const normPath = (p) => p.replace(/index\.html$/, '');
  $$('a[href*="#"]').forEach((link) => {
    link.addEventListener('click', (e) => {
      const url = new URL(link.getAttribute('href'), window.location.href);
      if (!url.hash || normPath(url.pathname) !== normPath(window.location.pathname)) return;
      const target = document.getElementById(decodeURIComponent(url.hash.slice(1)));
      if (!target) return;
      e.preventDefault();
      setMenu(false);
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      history.pushState(null, '', url.hash);
    });
  });

  /* ---------- 4. Окна-документы и баннер cookie ---------- */
  const PLACEHOLDER = '<p>Текст документа будет добавлен позже.</p>';
  const DOCS = {
    privacy: { title: 'Политика конфиденциальности', body: PLACEHOLDER },
    cookie: { title: 'Политика использования Cookie', body: PLACEHOLDER },
    social: { title: 'Соцсети', body: '<p>Это место пока пустует, но мы уже готовим запуск!</p>' }
  };

  const dlg = document.createElement('dialog');
  dlg.className = 'doc';
  dlg.innerHTML =
    '<div class="doc__box">' +
    '<button type="button" class="doc__close" aria-label="Закрыть">×</button>' +
    '<h2 class="doc__title"></h2><div class="doc__body"></div></div>';
  document.body.append(dlg);

  const closeDoc = () => (dlg.close ? dlg.close() : dlg.removeAttribute('open'));
  $('.doc__close', dlg).addEventListener('click', closeDoc);
  dlg.addEventListener('click', (e) => { if (e.target === dlg) closeDoc(); });

  function openDoc(key) {
    const doc = DOCS[key];
    if (!doc) return;
    if (isMenuOpen()) setMenu(false);
    $('.doc__title', dlg).textContent = doc.title;
    $('.doc__body', dlg).innerHTML = doc.body;
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  }

  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-doc]');
    if (!trigger) return;
    e.preventDefault();
    openDoc(trigger.dataset.doc);
  });

  // баннер cookie
  if (!local.get('linecad-cookie')) {
    const banner = document.createElement('div');
    banner.className = 'cookie';
    banner.setAttribute('role', 'region');
    banner.setAttribute('aria-label', 'Использование cookie');
    banner.innerHTML =
      '<p>Сайт использует файлы cookie. Подробнее — в ' +
      '<a href="#" data-doc="cookie">Политике использования Cookie</a>.</p>' +
      '<button type="button" class="cookie__btn">Принять</button>';
    document.body.append(banner);
    requestAnimationFrame(() => requestAnimationFrame(() => banner.classList.add('is-visible')));
    $('.cookie__btn', banner).addEventListener('click', () => {
      local.set('linecad-cookie', '1');
      banner.classList.remove('is-visible');
      setTimeout(() => banner.remove(), 450);
    });
  }

  /* ---------- 5. Аккордеон «Услуги» ---------- */
  $$('.accordion__item').forEach((item) => {
    const head = $('.accordion__head', item);
    head.addEventListener('click', () => {
      const open = item.classList.toggle('is-open');
      head.setAttribute('aria-expanded', String(open));
    });
  });

  /* ---------- 6. Слайдер главного изображения (фото и видео ряд) ---------- */
  $$('[data-slider]').forEach((slider) => {
    const slides = $$('.slide', slider);
    const counter = $('.slider__count', slider);
    let index = 0;

    const show = (n) => {
      index = (n + slides.length) % slides.length;
      slides.forEach((s, i) => s.classList.toggle('is-active', i === index));
      if (counter) counter.textContent = (index + 1) + ' / ' + slides.length;
    };

    $('[data-prev]', slider).addEventListener('click', () => show(index - 1));
    $('[data-next]', slider).addEventListener('click', () => show(index + 1));

    let startX = null;
    slider.addEventListener('touchstart', (e) => { startX = e.touches[0].clientX; }, { passive: true });
    slider.addEventListener('touchend', (e) => {
      if (startX === null) return;
      const dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 40) show(index + (dx < 0 ? 1 : -1));
      startX = null;
    });
    show(0);
  });

  /* ---------- 7. Каталог проектов ---------- */
  const gallery = $('#gallery');
  if (gallery) {
    const KEY = 'linecad-projects';
    const CATS = ['arch', 'master', 'interior'];
    const TYPES = ['all', 'residential', 'public', 'industrial'];
    const cards = $$('.card', gallery);
    const empty = $('#galleryEmpty');
    const catBtns = $$('[data-cat]');
    const typeBtns = $$('[data-type]');
    const realizedBtn = $('[data-realized]');

    let state = { cat: null, type: 'all', realized: false };
    let restoreScroll = null;

    // 1) категория из ссылки (с начальной страницы): projects.html?cat=arch
    const params = new URLSearchParams(window.location.search);
    if (CATS.includes(params.get('cat'))) state.cat = params.get('cat');

    // 2) возврат со страницы проекта (или кнопка «назад»): фильтры и позиция прокрутки восстанавливаются
    const nav = (performance.getEntriesByType && performance.getEntriesByType('navigation')[0]) || {};
    let saved = null;
    try { saved = JSON.parse(session.get(KEY)); } catch (e) { saved = null; }
    if (saved && (params.get('restore') === '1' || nav.type === 'back_forward')) {
      const s = saved.state || {};
      state = {
        cat: CATS.includes(s.cat) ? s.cat : null,
        type: TYPES.includes(s.type) ? s.type : 'all',
        realized: !!s.realized
      };
      restoreScroll = typeof saved.scroll === 'number' ? saved.scroll : null;
    }

    function apply() {
      let shown = 0;
      cards.forEach((card) => {
        const ok =
          (!state.cat || card.dataset.cat === state.cat) &&
          (state.type === 'all' || card.dataset.type === state.type) &&
          (!state.realized || card.dataset.realized === 'true');
        card.hidden = !ok;
        if (ok) shown++;
      });
      gallery.classList.toggle('is-filtered', !!state.cat || state.type !== 'all' || state.realized);
      empty.hidden = shown > 0;

      catBtns.forEach((b) => { const on = b.dataset.cat === state.cat; b.classList.toggle('is-active', on); b.setAttribute('aria-pressed', String(on)); });
      typeBtns.forEach((b) => { const on = b.dataset.type === state.type; b.classList.toggle('is-active', on); b.setAttribute('aria-pressed', String(on)); });
      realizedBtn.classList.toggle('is-active', state.realized);
      realizedBtn.setAttribute('aria-pressed', String(state.realized));
    }

    catBtns.forEach((b) => b.addEventListener('click', () => { state.cat = state.cat === b.dataset.cat ? null : b.dataset.cat; apply(); }));
    typeBtns.forEach((b) => b.addEventListener('click', () => { state.type = b.dataset.type; apply(); }));
    realizedBtn.addEventListener('click', () => { state.realized = !state.realized; apply(); });

    // сохраняем фильтры и позицию прокрутки при уходе со страницы
    const save = () => session.set(KEY, JSON.stringify({ state, scroll: window.scrollY }));
    window.addEventListener('pagehide', save);
    cards.forEach((c) => c.addEventListener('click', save));

    apply();
    if (restoreScroll !== null) {
      requestAnimationFrame(() => window.scrollTo({ top: restoreScroll, behavior: 'instant' }));
    }
  }
})();