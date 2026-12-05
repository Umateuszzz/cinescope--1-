// Listas personalizadas: criar, renomear, excluir e gerenciar filmes.
import { getLists, createList, renameList, deleteList, removeFromList } from '../services/storage.js';
import { movieCard } from '../components/movieCard.js';
import { emptyHTML } from '../components/states.js';
import { toast } from '../components/toast.js';
import { esc } from '../utils/dom.js';

export async function render(main, { signal }) {
  const draw = () => {
    const lists = getLists();
    main.innerHTML = `
      <section class="page">
        <h1>Minhas listas</h1>
        <form class="inline-form" id="create-list">
          <input type="text" name="name" maxlength="60" placeholder="Nome da nova lista (ex.: Ver no fim de semana)" aria-label="Nome da nova lista" required>
          <button class="btn" type="submit">Criar lista</button>
        </form>
        ${lists.length ? lists.map((l) => `
          <section class="list-block" data-list="${l.id}">
            <div class="section-head">
              <h2>${esc(l.name)} <span class="muted">(${l.movies.length})</span></h2>
              <div class="toolbar">
                <button class="btn secondary small" data-act="rename" type="button">Renomear</button>
                <button class="btn danger small" data-act="delete" type="button">Excluir</button>
              </div>
            </div>
            ${l.movies.length
              ? `<div class="grid">${l.movies.map((m) => movieCard(m, {
                extra: `<button type="button" class="icon-btn" data-act="remove" data-movie="${m.id}" title="Remover da lista" aria-label="Remover ${esc(m.title)} da lista">✕</button>`,
              })).join('')}</div>`
              : '<p class="muted">Lista vazia. Use o botão ＋ em qualquer filme para adicioná-lo aqui.</p>'}
          </section>`).join('') : emptyHTML('Você ainda não criou nenhuma lista.')}
      </section>`;
  };

  draw();

  main.addEventListener('submit', (e) => {
    if (e.target.id !== 'create-list') return;
    e.preventDefault();
    try {
      const list = createList(new FormData(e.target).get('name'));
      toast(`Lista "${list.name}" criada`);
      draw();
    } catch (err) { toast(err.message, 'error'); }
  });

  main.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const listId = btn.closest('[data-list]')?.dataset.list;
    const list = getLists().find((l) => l.id === listId);
    if (!list) return;
    if (btn.dataset.act === 'rename') {
      const name = prompt('Novo nome da lista:', list.name);
      if (name === null) return;
      try { renameList(listId, name); draw(); } catch (err) { toast(err.message, 'error'); }
    } else if (btn.dataset.act === 'delete') {
      if (confirm(`Excluir a lista "${list.name}"?`)) { deleteList(listId); toast('Lista excluída'); draw(); }
    } else if (btn.dataset.act === 'remove') {
      removeFromList(listId, Number(btn.dataset.movie));
      draw();
    }
  });

  // Atualiza ao mudar listas pelo diálogo ＋ (o ouvinte é removido ao sair da página).
  window.addEventListener('cs:store', (e) => { if (e.detail?.key === 'cs:lists') draw(); }, { signal });
}
