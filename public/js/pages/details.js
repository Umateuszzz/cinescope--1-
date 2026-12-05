// Detalhes do filme: pôster, backdrop, sinopse, elenco, gêneros, duração, nota e trailer.
import { tmdb } from '../services/tmdb.js';
import { addHistory, getPrefs } from '../services/storage.js';
import { actionButtons, registerMovie, movieRowHTML } from '../components/movieCard.js';
import { esc } from '../utils/dom.js';
import { imgUrl, year, runtime, rating, formatDate, money, number, PLACEHOLDER } from '../utils/format.js';

function pickTrailer(videos = []) {
  const yt = videos.filter((v) => v.site === 'YouTube' && /^[\w-]{6,20}$/.test(v.key));
  return yt.find((v) => v.type === 'Trailer' && v.official)
    || yt.find((v) => v.type === 'Trailer')
    || yt.find((v) => v.type === 'Teaser')
    || null;
}

export async function render(main, { params, signal }) {
  const id = Number(params[0]);
  const m = await tmdb.details(id, { signal });
  if (signal.aborted) return;

  registerMovie(m);
  addHistory({ type: 'view', movie: m });
  document.title = `${m.title} · CineScope`;

  // Se não houver sinopse no idioma escolhido, buscamos a sinopse real em inglês.
  let overview = m.overview;
  let overviewNote = '';
  if (!overview && getPrefs().language !== 'en-US') {
    try {
      const en = await tmdb.details(id, { signal, language: 'en-US' });
      if (en.overview) { overview = en.overview; overviewNote = ' <span class="muted">(em inglês)</span>'; }
    } catch (err) {
      if (err.name === 'AbortError') throw err;
    }
    if (signal.aborted) return;
  }

  const r = rating(m.vote_average, m.vote_count);
  const director = (m.credits?.crew || []).filter((c) => c.job === 'Director').map((c) => c.name);
  const cast = (m.credits?.cast || []).slice(0, 12);
  const trailer = pickTrailer(m.videos?.results);
  const recs = m.recommendations?.results || [];

  main.innerHTML = `
    <article class="details">
      <div class="backdrop">
        ${m.backdrop_path ? `<img src="${esc(imgUrl(m.backdrop_path, 'w1280'))}" alt="" aria-hidden="true" data-hide-on-error>` : ''}
      </div>
      <div class="details-main page">
        <img class="details-poster" src="${esc(imgUrl(m.poster_path, 'w500'))}" alt="Pôster de ${esc(m.title)}" width="500" height="750">
        <div class="details-info">
          <h1>${esc(m.title)} ${m.release_date ? `<span class="muted">(${year(m.release_date)})</span>` : ''}</h1>
          ${m.tagline ? `<p class="tagline">${esc(m.tagline)}</p>` : ''}
          <ul class="facts">
            <li><strong>${r ? `★ ${r}` : 'Sem nota'}</strong>${m.vote_count ? ` <span class="muted">(${number(m.vote_count)} votos)</span>` : ''}</li>
            <li>${runtime(m.runtime)}</li>
            <li>${formatDate(m.release_date)}</li>
            ${m.status ? `<li>${esc(m.status)}</li>` : ''}
          </ul>
          <div class="chips">${(m.genres || []).map((g) => `<a class="chip" href="#/explore?genre=${g.id}">${esc(g.name)}</a>`).join('')}</div>
          <div class="details-actions">${actionButtons(m)}</div>
          <h2>Sinopse</h2>
          <p>${overview ? esc(overview) + overviewNote : '<span class="muted">Sinopse não disponível no TMDB.</span>'}</p>
          <dl class="meta-grid">
            <div><dt>Direção</dt><dd>${director.length ? esc(director.join(', ')) : '—'}</dd></div>
            <div><dt>Título original</dt><dd>${esc(m.original_title || '—')}</dd></div>
            <div><dt>Orçamento</dt><dd>${money(m.budget)}</dd></div>
            <div><dt>Bilheteria</dt><dd>${money(m.revenue)}</dd></div>
          </dl>
          <p class="muted small">Dados fornecidos pelo <a href="https://www.themoviedb.org/movie/${m.id}" target="_blank" rel="noopener">TMDB</a>.</p>
        </div>
      </div>

      <section class="page section">
        <h2>Trailer</h2>
        ${trailer
          ? `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${trailer.key}" title="${esc(trailer.name)}" loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`
          : '<p class="muted">Nenhum trailer disponível no TMDB para este filme.</p>'}
      </section>

      <section class="page section">
        <h2>Elenco principal</h2>
        ${cast.length ? `<div class="row cast">${cast.map((c) => `
          <figure class="person">
            <img src="${esc(imgUrl(c.profile_path, 'w185', PLACEHOLDER.profile))}" data-fallback="${PLACEHOLDER.profile}" alt="${esc(c.name)}" loading="lazy" width="185" height="278">
            <figcaption><strong>${esc(c.name)}</strong><span class="muted">${esc(c.character || '')}</span></figcaption>
          </figure>`).join('')}</div>` : '<p class="muted">Elenco não informado no TMDB.</p>'}
      </section>

      <section class="page section">
        <h2>Recomendações</h2>
        ${recs.length ? movieRowHTML(recs) : '<p class="muted">O TMDB não tem recomendações para este filme.</p>'}
      </section>
    </article>`;
}
