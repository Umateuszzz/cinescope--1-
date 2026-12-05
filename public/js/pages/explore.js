// Explorar: busca (query), categorias (list) ou descoberta com filtros (gênero, ano, nota, ordenação).
import { tmdb, CATEGORY_LISTS } from '../services/tmdb.js';
import { addHistory, getPrefs, setPrefs } from '../services/storage.js';
import { movieGridHTML } from '../components/movieCard.js';
import { paginationHTML } from '../components/pagination.js';
import { loadingHTML, errorElement, emptyHTML } from '../components/states.js';
import { esc, navigate } from '../utils/dom.js';
import { number } from '../utils/format.js';
import { TMDB_MAX_PAGE } from '../config.js';

const SORTS = [
  ['popularity.desc', 'Mais populares'],
  ['popularity.asc', 'Menos populares'],
  ['vote_average.desc', 'Maior nota'],
  ['vote_average.asc', 'Menor nota'],
  ['primary_release_date.desc', 'Mais recentes'],
  ['primary_release_date.asc', 'Mais antigos'],
];
const RATINGS = [['', 'Qualquer nota'], ['5', '5+'], ['6', '6+'], ['7', '7+'], ['8', '8+'], ['9', '9+']];

function buildHash(state, page = 1) {
  const p = new URLSearchParams();
  for (const k of ['q', 'list', 'genre', 'year', 'rating', 'sort']) if (state[k]) p.set(k, state[k]);
  if (page > 1) p.set('page', page);
  const s = p.toString();
  return `#/explore${s ? `?${s}` : ''}`;
}

const opt = (value, label, selected) =>
  `<option value="${esc(value)}" ${String(value) === String(selected) ? 'selected' : ''}>${esc(label)}</option>`;

export async function render(main, { query, signal }) {
  const hasParams = [...query.keys()].length > 0;
  const saved = hasParams ? {} : getPrefs().lastFilters || {};
  const state = {
    q: (query.get('q') || '').trim(),
    list: CATEGORY_LISTS[query.get('list')] ? query.get('list') : '',
    genre: query.get('genre') ?? saved.genre ?? '',
    year: query.get('year') ?? saved.year ?? '',
    rating: query.get('rating') ?? saved.rating ?? '',
    sort: query.get('sort') ?? saved.sort ?? 'popularity.desc',
  };
  const page = Math.min(Math.max(parseInt(query.get('page'), 10) || 1, 1), TMDB_MAX_PAGE);
  const mode = state.q ? 'search' : state.list ? 'list' : 'discover';

  // Mantém o campo de busca do cabeçalho sincronizado com a URL.
  const headerInput = document.getElementById('search-input');
  if (headerInput && document.activeElement !== headerInput) headerInput.value = state.q;

  let genres = [];
  let genresError = '';
  try {
    genres = (await tmdb.genres({ signal })).genres || [];
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    genresError = err.message;
  }
  if (signal.aborted) return;

  const title = mode === 'search'
    ? `Resultados para "${esc(state.q)}"`
    : mode === 'list' ? esc(CATEGORY_LISTS[state.list].title) : 'Explorar filmes';
  const onlyYear = mode === 'search';
  const disabledAll = mode === 'list';
  const maxYear = new Date().getFullYear() + 5;

  main.innerHTML = `
    <section class="page">
      <h1>${title}</h1>
      <form class="filters" id="filters" aria-label="Filtros">
        <label>Gênero
          <select name="genre" ${onlyYear || disabledAll || !genres.length ? 'disabled' : ''}>
            ${opt('', 'Todos', state.genre)}${genres.map((g) => opt(g.id, g.name, state.genre)).join('')}
          </select>
        </label>
        <label>Ano
          <input type="number" name="year" min="1874" max="${maxYear}" placeholder="Ex.: 2024" value="${esc(state.year)}" ${disabledAll ? 'disabled' : ''}>
        </label>
        <label>Avaliação mínima
          <select name="rating" ${onlyYear || disabledAll ? 'disabled' : ''}>${RATINGS.map(([v, l]) => opt(v, l, state.rating)).join('')}</select>
        </label>
        <label>Ordenar por
          <select name="sort" ${onlyYear || disabledAll ? 'disabled' : ''}>${SORTS.map(([v, l]) => opt(v, l, state.sort)).join('')}</select>
        </label>
        <div class="filter-actions">
          <button class="btn" type="submit" ${disabledAll ? 'disabled' : ''}>Aplicar</button>
          <a class="btn secondary" href="#/explore?sort=popularity.desc" id="clear-filters">Limpar</a>
        </div>
      </form>
      ${onlyYear ? '<p class="note">Na busca por texto o TMDB permite filtrar apenas por ano. Limpe a busca para usar gênero, avaliação e ordenação.</p>' : ''}
      ${disabledAll ? '<p class="note">Esta é uma lista fixa do TMDB. Use <a href="#/explore">Explorar</a> para aplicar filtros.</p>' : ''}
      ${genresError ? `<p class="note warn">Não foi possível carregar os gêneros: ${esc(genresError)}</p>` : ''}
      <p class="summary muted" id="summary"></p>
      <div id="results">${loadingHTML('Buscando filmes...')}</div>
    </section>`;

  const form = main.querySelector('#filters');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const next = { q: state.q, list: '', genre: '', year: '', rating: '', sort: '' };
    for (const k of ['genre', 'year', 'rating', 'sort']) if (fd.has(k)) next[k] = String(fd.get(k)).trim();
    if (!state.q) setPrefs({ lastFilters: { genre: next.genre, year: next.year, rating: next.rating, sort: next.sort } });
    navigate(buildHash(next));
  });
  form.querySelectorAll('select').forEach((s) => s.addEventListener('change', () => form.requestSubmit()));
  main.querySelector('#clear-filters').addEventListener('click', () => {
    setPrefs({ lastFilters: {} });
    if (headerInput) headerInput.value = '';
  });

  await loadResults(main, { mode, state, page, signal });
}

async function loadResults(main, { mode, state, page, signal }) {
  const results = main.querySelector('#results');
  const summary = main.querySelector('#summary');
  results.innerHTML = loadingHTML('Buscando filmes...');
  try {
    let data;
    if (mode === 'search') data = await tmdb.search(state.q, { page, year: state.year }, { signal });
    else if (mode === 'list') data = await CATEGORY_LISTS[state.list].fetch(page, { signal });
    else data = await tmdb.discover(state, page, { signal });
    if (signal.aborted) return;

    if (mode === 'search' && page === 1) addHistory({ type: 'search', query: state.q, total: data.total_results });

    const movies = data.results || [];
    if (!movies.length) {
      summary.textContent = '';
      results.innerHTML = emptyHTML('Nenhum filme encontrado.', 'Tente outros termos ou remova alguns filtros.');
      return;
    }
    const totalPages = Math.min(data.total_pages || 1, TMDB_MAX_PAGE);
    summary.textContent = `${number(data.total_results)} resultado(s) · página ${page} de ${number(totalPages)}`;
    results.innerHTML = movieGridHTML(movies) + paginationHTML({
      page, totalPages, hrefFor: (p) => buildHash(state, p),
    });
  } catch (err) {
    if (err.name === 'AbortError' || signal.aborted) return;
    summary.textContent = '';
    results.innerHTML = '';
    results.append(errorElement(err.message, () => loadResults(main, { mode, state, page, signal })));
  }
}
