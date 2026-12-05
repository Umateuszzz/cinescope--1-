// Comparação de até 3 filmes: tabela + gráficos (Chart.js).
import { tmdb } from '../services/tmdb.js';
import { getCompare, toggleCompare, clearCompare, inCompare } from '../services/storage.js';
import { loadingHTML, errorElement, emptyHTML } from '../components/states.js';
import { toast } from '../components/toast.js';
import { esc } from '../utils/dom.js';
import { imgUrl, year, runtime, rating, money, number, formatDate } from '../utils/format.js';
import { debounce } from '../utils/debounce.js';
import { loadChart } from '../utils/chartLoader.js';
import { COMPARE_MAX, SEARCH_DEBOUNCE_MS, SEARCH_MIN_CHARS } from '../config.js';

const COLORS = ['#f2a93b', '#4fb3bf', '#c678dd'];
let charts = [];

export async function render(main, { signal }) {
  const selected = getCompare();

  main.innerHTML = `
    <section class="page">
      <div class="section-head">
        <h1>Comparar filmes <span class="muted">(${selected.length}/${COMPARE_MAX})</span></h1>
        ${selected.length ? '<button class="btn secondary" id="cmp-clear" type="button">Limpar comparação</button>' : ''}
      </div>
      <div class="compare-search">
        <label for="cmp-search">Adicionar filme</label>
        <input id="cmp-search" type="search" placeholder="Digite o nome de um filme..." autocomplete="off" ${selected.length >= COMPARE_MAX ? 'disabled' : ''}>
        <ul id="cmp-suggestions" class="suggestions" role="listbox"></ul>
      </div>
      <div id="cmp-content"></div>
    </section>`;

  main.querySelector('#cmp-clear')?.addEventListener('click', () => { clearCompare(); render(main, { signal }); });
  bindSearch(main, signal);

  const content = main.querySelector('#cmp-content');
  if (selected.length < 2) {
    content.innerHTML = emptyHTML(
      selected.length ? `Selecionado: ${selected[0].title}. Adicione mais um filme.` : 'Nenhum filme selecionado.',
      `Escolha de 2 a ${COMPARE_MAX} filmes pela busca acima ou pelo botão ⇄ nos cartões.`,
    );
    return;
  }

  content.innerHTML = loadingHTML('Carregando detalhes para comparação...');
  const results = await Promise.allSettled(selected.map((m) => tmdb.details(m.id, { signal })));
  if (signal.aborted) return;

  const movies = [];
  const failures = [];
  results.forEach((r, i) => (r.status === 'fulfilled' ? movies.push(r.value) : failures.push({ movie: selected[i], error: r.reason })));
  if (failures.some((f) => f.error?.name === 'AbortError')) return;

  content.innerHTML = '';
  failures.forEach((f) => content.append(errorElement(`"${f.movie.title}": ${f.error.message}`, () => render(main, { signal }))));
  if (movies.length < 2) return;

  content.insertAdjacentHTML('beforeend', tableHTML(movies) + `
    <div class="charts">
      <figure class="chart-box"><figcaption>Nota média (0–10)</figcaption><canvas id="ch-rating" role="img" aria-label="Gráfico de notas"></canvas></figure>
      <figure class="chart-box"><figcaption>Duração (minutos)</figcaption><canvas id="ch-runtime" role="img" aria-label="Gráfico de duração"></canvas></figure>
      <figure class="chart-box wide"><figcaption>Orçamento × Bilheteria (US$)</figcaption><canvas id="ch-money" role="img" aria-label="Gráfico de orçamento e bilheteria"></canvas>
        <p class="muted small">Valores ausentes no TMDB não são exibidos.</p></figure>
    </div>`);

  content.addEventListener('click', (e) => {
    const b = e.target.closest('[data-remove-cmp]');
    if (!b) return;
    const m = selected.find((x) => x.id === Number(b.dataset.removeCmp));
    if (m) { toggleCompare(m); render(main, { signal }); }
  });

  try {
    const Chart = await loadChart();
    if (signal.aborted) return;
    drawCharts(Chart, movies);
  } catch (err) {
    content.querySelector('.charts').innerHTML = `<p class="note warn">Gráficos indisponíveis: ${esc(err.message)} A tabela acima continua válida.</p>`;
  }
}

function best(movies, fn, higher = true) {
  const vals = movies.map(fn).filter((v) => typeof v === 'number' && v > 0);
  if (!vals.length) return null;
  return higher ? Math.max(...vals) : Math.min(...vals);
}

function tableHTML(movies) {
  const row = (label, fn, bestFn) => {
    const b = bestFn ? bestFn(movies) : null;
    return `<tr><th scope="row">${label}</th>${movies.map((m) => {
      const { text, value } = fn(m);
      return `<td class="${b !== null && value === b ? 'best' : ''}">${text}</td>`;
    }).join('')}</tr>`;
  };
  return `
  <div class="table-wrap">
    <table class="compare-table">
      <thead><tr><th></th>${movies.map((m) => `
        <th scope="col">
          <a href="#/movie/${m.id}"><img src="${esc(imgUrl(m.poster_path, 'w185'))}" alt="" width="92" height="138"><br>${esc(m.title)}</a>
          <br><button type="button" class="btn secondary small" data-remove-cmp="${m.id}">Remover</button>
        </th>`).join('')}</tr></thead>
      <tbody>
        ${row('Ano', (m) => ({ text: year(m.release_date) || '—' }))}
        ${row('Lançamento', (m) => ({ text: formatDate(m.release_date) }))}
        ${row('Nota', (m) => ({ text: rating(m.vote_average, m.vote_count) ?? 'sem nota', value: m.vote_count ? m.vote_average : null }), (ms) => best(ms, (m) => (m.vote_count ? m.vote_average : null)))}
        ${row('Votos', (m) => ({ text: number(m.vote_count), value: m.vote_count }), (ms) => best(ms, (m) => m.vote_count))}
        ${row('Popularidade', (m) => ({ text: number(m.popularity), value: m.popularity }), (ms) => best(ms, (m) => m.popularity))}
        ${row('Duração', (m) => ({ text: runtime(m.runtime) }))}
        ${row('Gêneros', (m) => ({ text: esc((m.genres || []).map((g) => g.name).join(', ') || '—') }))}
        ${row('Direção', (m) => ({ text: esc((m.credits?.crew || []).filter((c) => c.job === 'Director').map((c) => c.name).join(', ') || '—') }))}
        ${row('Orçamento', (m) => ({ text: money(m.budget) }))}
        ${row('Bilheteria', (m) => ({ text: money(m.revenue), value: m.revenue }), (ms) => best(ms, (m) => m.revenue))}
      </tbody>
    </table>
  </div>
  <p class="muted small">Em destaque: melhor valor em cada linha. Fonte: TMDB.</p>`;
}

function drawCharts(Chart, movies) {
  charts.forEach((c) => c.destroy());
  charts = [];
  const css = getComputedStyle(document.documentElement);
  const text = css.getPropertyValue('--text-muted').trim() || '#aaa';
  const grid = css.getPropertyValue('--border').trim() || '#333';
  const labels = movies.map((m) => m.title);
  const base = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { labels: { color: text } } },
    scales: { x: { ticks: { color: text }, grid: { color: grid } }, y: { ticks: { color: text }, grid: { color: grid }, beginAtZero: true } },
  };
  const colors = movies.map((_, i) => COLORS[i % COLORS.length]);

  charts.push(new Chart(document.getElementById('ch-rating'), {
    type: 'bar',
    data: { labels, datasets: [{ label: 'Nota', data: movies.map((m) => (m.vote_count ? m.vote_average : null)), backgroundColor: colors }] },
    options: { ...base, plugins: { legend: { display: false } }, scales: { ...base.scales, y: { ...base.scales.y, max: 10 } } },
  }));
  charts.push(new Chart(document.getElementById('ch-runtime'), {
    type: 'bar',
    data: { labels, datasets: [{ label: 'Minutos', data: movies.map((m) => m.runtime || null), backgroundColor: colors }] },
    options: { ...base, plugins: { legend: { display: false } } },
  }));
  charts.push(new Chart(document.getElementById('ch-money'), {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label: 'Orçamento', data: movies.map((m) => m.budget || null), backgroundColor: '#6c7a89' },
        { label: 'Bilheteria', data: movies.map((m) => m.revenue || null), backgroundColor: '#f2a93b' },
      ],
    },
    options: base,
  }));
}

function bindSearch(main, signal) {
  const input = main.querySelector('#cmp-search');
  const list = main.querySelector('#cmp-suggestions');
  let ctrl;

  const run = debounce(async () => {
    const q = input.value.trim();
    ctrl?.abort();
    if (q.length < SEARCH_MIN_CHARS) { list.innerHTML = ''; return; }
    ctrl = new AbortController();
    signal.addEventListener('abort', () => ctrl.abort(), { once: true });
    list.innerHTML = '<li class="muted">Buscando...</li>';
    try {
      const data = await tmdb.search(q, { page: 1 }, { signal: ctrl.signal });
      const items = (data.results || []).slice(0, 6);
      list.innerHTML = items.length ? items.map((m) => `
        <li><button type="button" data-add='${m.id}' ${inCompare(m.id) ? 'disabled' : ''}>
          ${esc(m.title)} <span class="muted">${year(m.release_date)}</span>
        </button></li>`).join('') : '<li class="muted">Nenhum resultado.</li>';
      list._results = items;
    } catch (err) {
      if (err.name === 'AbortError') return;
      list.innerHTML = `<li class="error-text">${esc(err.message)}</li>`;
    }
  }, SEARCH_DEBOUNCE_MS);

  input.addEventListener('input', run);
  list.addEventListener('click', (e) => {
    const b = e.target.closest('[data-add]');
    if (!b) return;
    const m = (list._results || []).find((x) => x.id === Number(b.dataset.add));
    if (!m) return;
    const r = toggleCompare(m);
    if (r.error) { toast(r.error, 'error'); return; }
    render(main, { signal });
  });
}
