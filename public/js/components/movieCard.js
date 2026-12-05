// Cartão de filme + ações (favoritar, adicionar à lista, comparar) via delegação de eventos.
import { esc } from '../utils/dom.js';
import { imgUrl, year, rating } from '../utils/format.js';
import { isFavorite, inCompare, toggleFavorite, toggleCompare, snapshot } from '../services/storage.js';
import { openListDialog } from './listDialog.js';
import { toast } from './toast.js';

const registry = new Map(); // id -> snapshot, para as ações dos botões

export function registerMovie(m) {
  registry.set(m.id, snapshot(m));
}

export function ratingBadge(avg, count) {
  const r = rating(avg, count);
  return r
    ? `<span class="rating" title="Nota média no TMDB">★ ${r}</span>`
    : '<span class="rating none" title="Sem votos suficientes">sem nota</span>';
}

export function actionButtons(m) {
  const fav = isFavorite(m.id);
  const cmp = inCompare(m.id);
  const t = esc(m.title);
  return `
    <button type="button" class="icon-btn fav" data-action="fav" data-id="${m.id}" aria-pressed="${fav}" title="Favoritar" aria-label="Favoritar ${t}">♥</button>
    <button type="button" class="icon-btn" data-action="list" data-id="${m.id}" title="Adicionar a uma lista" aria-label="Adicionar ${t} a uma lista">＋</button>
    <button type="button" class="icon-btn cmp" data-action="compare" data-id="${m.id}" aria-pressed="${cmp}" title="Comparar" aria-label="Comparar ${t}">⇄</button>`;
}

export function movieCard(m, { extra = '' } = {}) {
  registerMovie(m);
  const title = esc(m.title || m.original_title);
  return `
  <article class="card">
    <a class="card-link" href="#/movie/${m.id}">
      <img class="poster" src="${esc(imgUrl(m.poster_path, 'w342'))}" alt="Pôster de ${title}" loading="lazy" width="342" height="513">
      <div class="card-body">
        <h3 class="card-title">${title}</h3>
        <p class="card-meta"><span>${year(m.release_date) || 's/ data'}</span>${ratingBadge(m.vote_average, m.vote_count)}</p>
      </div>
    </a>
    <div class="card-actions">${actionButtons(m)}${extra}</div>
  </article>`;
}

export function movieGridHTML(movies, opts) {
  return `<div class="grid">${movies.map((m) => movieCard(m, opts?.(m))).join('')}</div>`;
}

export function movieRowHTML(movies) {
  return `<div class="row">${movies.map((m) => movieCard(m)).join('')}</div>`;
}

/** Atualiza o estado visual de todos os botões de um filme na página. */
export function syncButtons(id) {
  document.querySelectorAll(`[data-action="fav"][data-id="${id}"]`).forEach((b) => b.setAttribute('aria-pressed', String(isFavorite(id))));
  document.querySelectorAll(`[data-action="compare"][data-id="${id}"]`).forEach((b) => b.setAttribute('aria-pressed', String(inCompare(id))));
}

let bound = false;
export function bindCardActions() {
  if (bound) return;
  bound = true;
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn || !['fav', 'list', 'compare'].includes(btn.dataset.action)) return;
    const id = Number(btn.dataset.id);
    const movie = registry.get(id);
    if (!movie) return;
    e.preventDefault();

    if (btn.dataset.action === 'fav') {
      const added = toggleFavorite(movie);
      toast(added ? `"${movie.title}" adicionado aos favoritos` : `"${movie.title}" removido dos favoritos`);
    } else if (btn.dataset.action === 'compare') {
      const r = toggleCompare(movie);
      if (r.error) toast(r.error, 'error');
      else toast(r.added ? `"${movie.title}" adicionado à comparação` : `"${movie.title}" removido da comparação`);
    } else {
      openListDialog(movie);
    }
    syncButtons(id);
  });
}
