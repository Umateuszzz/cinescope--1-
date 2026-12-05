// Ponto de entrada: roteador por hash, busca global com debounce e preferências.
import * as home from './pages/home.js';
import * as explore from './pages/explore.js';
import * as details from './pages/details.js';
import * as favorites from './pages/favorites.js';
import * as lists from './pages/lists.js';
import * as historyPage from './pages/history.js';
import * as compare from './pages/compare.js';
import * as notFound from './pages/notFound.js';
import { bindCardActions } from './components/movieCard.js';
import { loadingHTML, errorElement } from './components/states.js';
import { toast } from './components/toast.js';
import { getPrefs, setPrefs, getFavorites, getCompare } from './services/storage.js';
import { clearCache, purgeExpired } from './services/cache.js';
import { $, $$, esc, navigate } from './utils/dom.js';
import { debounce } from './utils/debounce.js';
import { PLACEHOLDER } from './utils/format.js';
import { LANGUAGES, SEARCH_DEBOUNCE_MS, SEARCH_MIN_CHARS } from './config.js';

const ROUTES = [
  { re: /^\/$/, page: home, nav: 'home', title: 'Início' },
  { re: /^\/explore$/, page: explore, nav: 'explore', title: 'Explorar' },
  { re: /^\/movie\/(\d+)$/, page: details, nav: '', title: 'Filme' },
  { re: /^\/favorites$/, page: favorites, nav: 'favorites', title: 'Favoritos' },
  { re: /^\/lists$/, page: lists, nav: 'lists', title: 'Listas' },
  { re: /^\/history$/, page: historyPage, nav: 'history', title: 'Histórico' },
  { re: /^\/compare$/, page: compare, nav: 'compare', title: 'Comparar' },
];

let routeCtrl;

function parseHash() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [path, qs = ''] = raw.split('?');
  return { path: path || '/', query: new URLSearchParams(qs) };
}

async function router() {
  routeCtrl?.abort(); // cancela requisições da página anterior (inclui buscas pendentes)
  const ctrl = new AbortController();
  routeCtrl = ctrl;

  const { path, query } = parseHash();
  let route = null;
  let params = [];
  for (const r of ROUTES) {
    const m = path.match(r.re);
    if (m) { route = r; params = m.slice(1); break; }
  }
  const page = route?.page || notFound;
  document.title = `${route?.title || 'Não encontrado'} · CineScope`;
  $$('#nav a').forEach((a) => a.classList.toggle('active', a.dataset.nav === route?.nav));
  $('#nav').classList.remove('open');
  $('.nav-toggle').setAttribute('aria-expanded', 'false');

  // Cada rota recebe um contêiner novo: os ouvintes de eventos da página anterior são descartados.
  const main = $('#main');
  const view = document.createElement('div');
  view.className = 'view';
  view.innerHTML = loadingHTML();
  main.replaceChildren(view);
  window.scrollTo(0, 0);

  try {
    await page.render(view, { params, query, signal: ctrl.signal });
  } catch (err) {
    if (err.name === 'AbortError' || ctrl.signal.aborted) return;
    if (err.name !== 'ApiError') console.error(err); // erros de API já são exibidos na tela
    view.replaceChildren(errorElement(err.message, router));
  }
}

function updateBadges() {
  const fav = getFavorites().length;
  const cmp = getCompare().length;
  $('#fav-count').textContent = fav || '';
  $('#cmp-count').textContent = cmp || '';
}

function setupSearch() {
  const form = $('#search-form');
  const input = $('#search-input');
  const go = () => {
    const q = input.value.trim();
    const onExplore = parseHash().path === '/explore';
    if (q.length >= SEARCH_MIN_CHARS) navigate(`#/explore?q=${encodeURIComponent(q)}`, { replace: onExplore });
    else if (!q && onExplore && parseHash().query.get('q')) navigate('#/explore', { replace: true });
  };
  const debounced = debounce(go, SEARCH_DEBOUNCE_MS);
  input.addEventListener('input', debounced);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    debounced.cancel();
    const q = input.value.trim();
    if (q.length < SEARCH_MIN_CHARS) { toast(`Digite pelo menos ${SEARCH_MIN_CHARS} caracteres.`, 'error'); return; }
    navigate(`#/explore?q=${encodeURIComponent(q)}`);
  });
}

function setupPrefs() {
  const select = $('#lang-select');
  const { language } = getPrefs();
  select.innerHTML = LANGUAGES.map((l) => `<option value="${l.code}" ${l.code === language ? 'selected' : ''}>${esc(l.label)}</option>`).join('');
  document.documentElement.lang = language;
  select.addEventListener('change', () => {
    setPrefs({ language: select.value });
    document.documentElement.lang = select.value;
    toast('Idioma atualizado');
    router();
  });
  $('#clear-cache').addEventListener('click', () => {
    clearCache();
    toast('Cache limpo. Os dados serão buscados novamente.');
    router();
  });
}

function setupImageFallback() {
  // Imagens que falharam antes deste script carregar (ex.: logo do rodapé).
  $$('img[data-hide-on-error]').forEach((img) => { if (img.complete && img.naturalWidth === 0) img.hidden = true; });
  // Imagens quebradas recebem uma imagem alternativa (sem handlers inline, compatível com CSP).
  document.addEventListener('error', (e) => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement)) return;
    if (img.dataset.hideOnError !== undefined) { img.hidden = true; return; }
    if (img.dataset.failed) return;
    img.dataset.failed = '1';
    img.src = img.dataset.fallback || PLACEHOLDER.poster;
  }, true);
}

function setupNavToggle() {
  const btn = $('.nav-toggle');
  btn.addEventListener('click', () => {
    const open = $('#nav').classList.toggle('open');
    btn.setAttribute('aria-expanded', String(open));
  });
}

function init() {
  purgeExpired();
  setupImageFallback();
  setupSearch();
  setupPrefs();
  setupNavToggle();
  bindCardActions();
  updateBadges();
  window.addEventListener('cs:store', updateBadges);
  window.addEventListener('cs:store-error', () => toast('Não foi possível salvar: armazenamento local cheio ou bloqueado.', 'error'));
  window.addEventListener('hashchange', router);
  router();
}

init();
