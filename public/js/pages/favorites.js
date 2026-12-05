import { getFavorites, clearFavorites } from '../services/storage.js';
import { movieGridHTML } from '../components/movieCard.js';
import { emptyHTML } from '../components/states.js';
import { toast } from '../components/toast.js';

const SORTERS = {
  recent: (a, b) => (b.addedAt || 0) - (a.addedAt || 0),
  title: (a, b) => a.title.localeCompare(b.title),
  rating: (a, b) => (b.vote_average ?? -1) - (a.vote_average ?? -1),
  year: (a, b) => (b.release_date || '').localeCompare(a.release_date || ''),
};

export async function render(main, { signal }) {
  let sort = 'recent';

  const draw = () => {
    const favs = getFavorites().sort(SORTERS[sort]);
    main.innerHTML = `
      <section class="page">
        <div class="section-head">
          <h1>Meus favoritos <span class="muted">(${favs.length})</span></h1>
          ${favs.length ? `
          <div class="toolbar">
            <label>Ordenar
              <select id="fav-sort">
                <option value="recent">Adicionados recentemente</option>
                <option value="title">Título (A–Z)</option>
                <option value="rating">Maior nota</option>
                <option value="year">Mais recentes</option>
              </select>
            </label>
            <button class="btn secondary" id="fav-clear" type="button">Limpar todos</button>
          </div>` : ''}
        </div>
        ${favs.length ? movieGridHTML(favs) : emptyHTML('Você ainda não favoritou nenhum filme.', 'Use o botão ♥ nos cartões ou na página do filme.')}
      </section>`;

    const select = main.querySelector('#fav-sort');
    if (select) {
      select.value = sort;
      select.addEventListener('change', () => { sort = select.value; draw(); });
      main.querySelector('#fav-clear').addEventListener('click', () => {
        if (confirm('Remover todos os favoritos?')) { clearFavorites(); toast('Favoritos removidos'); draw(); }
      });
    }
  };

  draw();
  // Redesenha quando um favorito é removido pelo próprio cartão.
  window.addEventListener('cs:store', (e) => { if (e.detail?.key === 'cs:favorites') draw(); }, { signal });
}
