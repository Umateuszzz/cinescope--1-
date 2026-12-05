// Página inicial: tendências, populares, lançamentos, em breve e recomendações.
import { tmdb, CATEGORY_LISTS } from '../services/tmdb.js';
import { getFavorites, getHistory } from '../services/storage.js';
import { movieRowHTML } from '../components/movieCard.js';
import { skeletonRowHTML, errorElement, emptyHTML } from '../components/states.js';
import { esc } from '../utils/dom.js';
import { imgUrl, year, rating } from '../utils/format.js';

/** Semente para recomendações: favorito mais recente, senão último filme visto. */
function recommendationSeed() {
  const fav = getFavorites()[0];
  if (fav) return { movie: fav, reason: 'favoritou' };
  const viewed = getHistory().find((h) => h.type === 'view');
  return viewed ? { movie: viewed.movie, reason: 'viu' } : null;
}

function sectionShell(id, title, moreHref) {
  return `
    <section class="section" id="sec-${id}" aria-labelledby="h-${id}">
      <div class="section-head">
        <h2 id="h-${id}">${esc(title)}</h2>
        ${moreHref ? `<a class="more" href="${moreHref}">Ver todos ›</a>` : ''}
      </div>
      <div class="section-body">${skeletonRowHTML()}</div>
    </section>`;
}

async function fillSection(main, id, loader, signal, onData) {
  const body = main.querySelector(`#sec-${id} .section-body`);
  if (!body) return;
  body.innerHTML = skeletonRowHTML();
  try {
    const data = await loader({ signal });
    if (signal.aborted) return;
    const movies = data.results || [];
    body.innerHTML = movies.length ? movieRowHTML(movies) : emptyHTML('Nenhum filme encontrado nesta seção.');
    onData?.(movies);
  } catch (err) {
    if (err.name === 'AbortError' || signal.aborted) return;
    body.innerHTML = '';
    body.append(errorElement(err.message, () => fillSection(main, id, loader, signal, onData)));
  }
}

function renderHero(main, movie) {
  const hero = main.querySelector('#hero');
  if (!hero || !movie) return;
  const r = rating(movie.vote_average, movie.vote_count);
  hero.innerHTML = `
    ${movie.backdrop_path ? `<img class="hero-bg" src="${esc(imgUrl(movie.backdrop_path, 'w1280'))}" alt="" aria-hidden="true" data-hide-on-error>` : ''}
    <div class="hero-content">
      <span class="eyebrow">Destaque da semana</span>
      <h1>${esc(movie.title)}</h1>
      <p class="hero-meta">${year(movie.release_date)}${r ? ` · ★ ${r}` : ''}</p>
      <p class="hero-overview">${esc(movie.overview || '')}</p>
      <a class="btn" href="#/movie/${movie.id}">Ver detalhes</a>
    </div>`;
  hero.hidden = false;
}

export async function render(main, { signal }) {
  const seed = recommendationSeed();
  const recTitle = seed ? `Porque você ${seed.reason} "${seed.movie.title}"` : 'Recomendações para você';

  main.innerHTML = `
    <div class="hero" id="hero" hidden></div>
    <div class="page">
      ${sectionShell('trending', CATEGORY_LISTS.trending.title, '#/explore?list=trending')}
      ${sectionShell('popular', CATEGORY_LISTS.popular.title, '#/explore?list=popular')}
      ${sectionShell('now_playing', CATEGORY_LISTS.now_playing.title, '#/explore?list=now_playing')}
      ${sectionShell('upcoming', CATEGORY_LISTS.upcoming.title, '#/explore?list=upcoming')}
      ${sectionShell('recs', recTitle, '')}
    </div>`;

  fillSection(main, 'trending', (o) => tmdb.trending('week', 1, o), signal, (m) => renderHero(main, m.find((x) => x.backdrop_path)));
  fillSection(main, 'popular', (o) => tmdb.popular(1, o), signal);
  fillSection(main, 'now_playing', (o) => tmdb.nowPlaying(1, o), signal);
  fillSection(main, 'upcoming', (o) => tmdb.upcoming(1, o), signal);

  if (seed) {
    fillSection(main, 'recs', (o) => tmdb.recommendations(seed.movie.id, 1, o), signal);
  } else {
    main.querySelector('#sec-recs .section-body').innerHTML = emptyHTML(
      'Ainda não temos recomendações personalizadas.',
      'Favorite ou abra os detalhes de um filme e as sugestões aparecerão aqui.',
    );
  }
}
