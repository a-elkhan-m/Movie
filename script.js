/* ====== НАСТРОЙКИ ====== */
// Ключ TMDB. Замени на свой — инструкция в конце ответа.
const API_KEY = '8e962e9d90214ac8cfd7b9b73a054ac5';
const BASE = 'https://api.themoviedb.org/3';
const IMG = 'https://image.tmdb.org/t/p/w500';

/* ====== DOM ====== */
const form          = document.getElementById('searchForm');
const input         = document.getElementById('searchInput');
const homeView      = document.getElementById('homeView');
const searchView    = document.getElementById('searchView');
const searchStatus  = document.getElementById('searchStatus');
const searchGrid    = document.getElementById('searchGrid');
const moreWrap      = document.getElementById('moreWrap');
const moreBtn       = document.getElementById('moreBtn');
const modal         = document.getElementById('modal');
const modalBody     = document.getElementById('modalBody');
const closeBtn      = document.getElementById('closeBtn');

const nowPlayingRow = document.getElementById('nowPlayingRow');
const popularRow    = document.getElementById('popularRow');
const topRatedRow   = document.getElementById('topRatedRow');

/* ====== СОСТОЯНИЕ ====== */
let query   = '';
let page    = 1;
let total   = 0;
let loading = false;

/* ====== УТИЛИТЫ ====== */
const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
}[c]));

function plural(n, one, few, many) {
  const n10 = n % 10, n100 = n % 100;
  if (n10 === 1 && n100 !== 11) return one;
  if (n10 >= 2 && n10 <= 4 && (n100 < 10 || n100 >= 20)) return few;
  return many;
}

function setSearchStatus(html, isError = false) {
  searchStatus.innerHTML = html;
  searchStatus.classList.toggle('error', isError);
}

function posterHTML(path, title = '') {
  if (path) {
    return `<img src="${IMG}${path}" alt="${escapeHtml(title)}" loading="lazy">`;
  }
  return `<div class="poster-fallback">${escapeHtml(title || 'Нет постера')}</div>`;
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d)) return dateStr;
  return d.toLocaleDateString('ru-RU', { year: 'numeric' });
}

/* ====== API ====== */
async function api(path, params = {}) {
  const url = `${BASE}${path}?` + new URLSearchParams({
    api_key: API_KEY,
    language: 'ru-RU',
    ...params
  });
  const res = await fetch(url);
  if (!res.ok) throw new Error('Ошибка сети: ' + res.status);
  return res.json();
}

/* ====== ГЛАВНАЯ: ПОДБОРКИ ====== */
async function loadCollection(endpoint, container) {
  container.innerHTML = '<div class="spinner" style="margin:20px auto"></div>';

  try {
    const data = await api(endpoint, { page: 1 });
    const movies = data.results || [];
    container.innerHTML = '';

    if (!movies.length) {
      container.innerHTML = '<p class="status">Пока ничего нет</p>';
      return;
    }

    const frag = document.createDocumentFragment();

    movies.slice(0, 12).forEach(m => {
      const el = document.createElement('article');
      el.className = 'card';
      el.dataset.id = m.id;
      el.innerHTML = `
        <div class="poster">${posterHTML(m.poster_path, m.title)}</div>
        <div class="card-info">
          <div class="card-title">${escapeHtml(m.title)}</div>
          <div class="card-meta">
            <span>${formatDate(m.release_date)}</span>
            ${m.vote_average ? `<span class="rating">⭐ ${m.vote_average.toFixed(1)}</span>` : ''}
          </div>
        </div>`;
      frag.appendChild(el);
    });

    container.appendChild(frag);
  } catch (e) {
    container.innerHTML = `<p class="status error">😕 ${escapeHtml(e.message)}</p>`;
  }
}

function loadHome() {
  loadCollection('/movie/now_playing', nowPlayingRow);
  loadCollection('/movie/popular', popularRow);
  loadCollection('/movie/top_rated', topRatedRow);
}

/* ====== ПОИСК ====== */
async function doSearch(q) {
  if (loading) return;
  query = q.trim();

  if (!query) {
    showHome();
    return;
  }

  loading = true;
  page = 1;
  homeView.style.display = 'none';
  searchView.style.display = 'block';
  searchGrid.innerHTML = '';
  moreWrap.style.display = 'none';
  setSearchStatus('<div class="spinner"></div>');

  try {
    const data = await api('/search/movie', { query, page });
    total = data.total_results || 0;
    renderMovies(data.results || []);

    if (total > 20) moreWrap.style.display = 'block';
    setSearchStatus(`Найдено: ${total} ${plural(total, 'фильм', 'фильма', 'фильмов')}`);
  } catch (e) {
    setSearchStatus(`😕 ${escapeHtml(e.message)}`, true);
  } finally {
    loading = false;
  }
}

async function loadMore() {
  if (loading) return;
  loading = true;
  moreBtn.textContent = 'Загрузка…';

  try {
    page++;
    const data = await api('/search/movie', { query, page });
    renderMovies(data.results || []);

    if (page * 20 >= total) moreWrap.style.display = 'none';
  } catch (e) {
    setSearchStatus(`😕 ${escapeHtml(e.message)}`, true);
    moreWrap.style.display = 'none';
  } finally {
    loading = false;
    moreBtn.textContent = 'Показать ещё';
  }
}

function renderMovies(list) {
  const frag = document.createDocumentFragment();

  list.forEach(m => {
    const el = document.createElement('article');
    el.className = 'card';
    el.dataset.id = m.id;
    el.innerHTML = `
      <div class="poster">${posterHTML(m.poster_path, m.title)}</div>
      <div class="card-info">
        <div class="card-title">${escapeHtml(m.title)}</div>
        <div class="card-meta">
          <span>${formatDate(m.release_date)}</span>
          ${m.vote_average ? `<span class="rating">⭐ ${m.vote_average.toFixed(1)}</span>` : ''}
        </div>
      </div>`;
    frag.appendChild(el);
  });

  searchGrid.appendChild(frag);
}

function showHome() {
  homeView.style.display = 'block';
  searchView.style.display = 'none';
  input.value = '';
}

/* ====== ДЕТАЛИ ФИЛЬМА ====== */
async function openDetails(id) {
  modal.classList.add('open');
  modalBody.innerHTML = '<div class="spinner" style="margin:40px auto"></div>';

  try {
    const d = await api(`/movie/${id}`);
    modalBody.innerHTML = renderDetails(d);
  } catch (e) {
    modalBody.innerHTML = `<p class="status error">😕 ${escapeHtml(e.message)}</p>`;
  }
}

function renderDetails(d) {
  const genres = (d.genres || []).map(g => g.name);
  const runtime = d.runtime ? `${d.runtime} мин.` : '';
  const meta = [formatDate(d.release_date), runtime].filter(Boolean).join(' · ');
  const rating = d.vote_average ? d.vote_average.toFixed(1) : null;

  return `
    <div class="details">
      <div class="poster">${posterHTML(d.poster_path, d.title)}</div>
      <div>
        <h2 class="d-title">${escapeHtml(d.title)}</h2>
        <div class="d-sub">${escapeHtml(meta)}</div>

        <div class="chips">
          ${rating ? `<span class="chip accent">⭐ ${rating} / 10</span>` : ''}
          ${genres.map(g => `<span class="chip">${escapeHtml(g)}</span>`).join('')}
        </div>

        <p class="d-plot">
          ${escapeHtml(d.overview || 'Описание отсутствует.')}
        </p>

        ${d.tagline ? `<div class="d-row"><b>Слоган:</b> ${escapeHtml(d.tagline)}</div>` : ''}
        ${d.status ? `<div class="d-row"><b>Статус:</b> ${escapeHtml(d.status)}</div>` : ''}
      </div>
    </div>`;
}

/* ====== СОБЫТИЯ ====== */
form.addEventListener('submit', e => {
  e.preventDefault();
  doSearch(input.value);
});

let debounceTimer;
input.addEventListener('input', () => {
  clearTimeout(debounceTimer);
  const v = input.value.trim();

  if (v.length === 0) {
    showHome();
    return;
  }
  if (v.length < 2) return;

  debounceTimer = setTimeout(() => doSearch(v), 550);
});

moreBtn.addEventListener('click', loadMore);

// клик по карточке — в подборках или в поиске
document.addEventListener('click', e => {
  const card = e.target.closest('.card');
  if (card && card.dataset.id) openDetails(card.dataset.id);
});

closeBtn.addEventListener('click', () => modal.classList.remove('open'));
modal.addEventListener('click', e => {
  if (e.target === modal) modal.classList.remove('open');
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') modal.classList.remove('open');
});

/* ====== СТАРТ ====== */
loadHome();