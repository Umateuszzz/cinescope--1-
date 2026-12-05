// Histórico de consultas: buscas feitas e filmes visualizados.
import { getHistory, removeHistoryItem, clearHistory } from '../services/storage.js';
import { emptyHTML } from '../components/states.js';
import { esc } from '../utils/dom.js';
import { imgUrl, year, formatDateTime } from '../utils/format.js';

export async function render(main) {
  const draw = () => {
    const items = getHistory();
    const searches = items.filter((i) => i.type === 'search');
    const views = items.filter((i) => i.type === 'view');
    const removeBtn = (i) => `<button class="icon-btn" data-remove="${i.id}" type="button" title="Remover" aria-label="Remover do histórico">✕</button>`;

    main.innerHTML = `
      <section class="page">
        <div class="section-head">
          <h1>Histórico</h1>
          ${items.length ? '<button class="btn secondary" data-clear="all" type="button">Limpar tudo</button>' : ''}
        </div>

        <div class="section-head"><h2>Buscas</h2>${searches.length ? '<button class="btn secondary small" data-clear="search" type="button">Limpar buscas</button>' : ''}</div>
        ${searches.length ? `<ul class="history-list">${searches.map((i) => `
          <li>
            <a href="#/explore?q=${encodeURIComponent(i.query)}"><strong>${esc(i.query)}</strong></a>
            <span class="muted">${i.total != null ? `${i.total} resultado(s) · ` : ''}${formatDateTime(i.at)}</span>
            ${removeBtn(i)}
          </li>`).join('')}</ul>` : emptyHTML('Nenhuma busca registrada.')}

        <div class="section-head"><h2>Filmes visualizados</h2>${views.length ? '<button class="btn secondary small" data-clear="view" type="button">Limpar visualizados</button>' : ''}</div>
        ${views.length ? `<ul class="history-list">${views.map((i) => `
          <li>
            <img src="${esc(imgUrl(i.movie.poster_path, 'w92'))}" alt="" width="46" height="69" loading="lazy">
            <a href="#/movie/${i.movie.id}"><strong>${esc(i.movie.title)}</strong> <span class="muted">${year(i.movie.release_date)}</span></a>
            <span class="muted">${formatDateTime(i.at)}</span>
            ${removeBtn(i)}
          </li>`).join('')}</ul>` : emptyHTML('Nenhum filme visualizado ainda.')}
      </section>`;
  };

  draw();
  main.addEventListener('click', (e) => {
    const rm = e.target.closest('[data-remove]');
    if (rm) { removeHistoryItem(rm.dataset.remove); draw(); return; }
    const clr = e.target.closest('[data-clear]');
    if (clr && confirm('Limpar este histórico?')) {
      clearHistory(clr.dataset.clear === 'all' ? undefined : clr.dataset.clear);
      draw();
    }
  });
}
