// Diálogo para adicionar/remover um filme das listas personalizadas.
import { esc } from '../utils/dom.js';
import { getLists, createList, addToList, removeFromList } from '../services/storage.js';
import { toast } from './toast.js';

let current = null;

function render(dialog) {
  const lists = getLists();
  const items = lists.length
    ? lists.map((l) => {
      const checked = l.movies.some((m) => m.id === current.id);
      return `<label class="check"><input type="checkbox" data-list="${l.id}" ${checked ? 'checked' : ''}> ${esc(l.name)} <span class="muted">(${l.movies.length})</span></label>`;
    }).join('')
    : '<p class="muted">Você ainda não tem listas. Crie a primeira abaixo.</p>';

  dialog.innerHTML = `
    <form method="dialog" class="dialog-body">
      <h2>Adicionar à lista</h2>
      <p class="muted">${esc(current.title)}</p>
      <div class="check-list">${items}</div>
      <div class="inline-form">
        <input type="text" id="new-list-name" maxlength="60" placeholder="Nova lista..." aria-label="Nome da nova lista">
        <button type="button" class="btn" id="new-list-btn">Criar e adicionar</button>
      </div>
      <div class="dialog-actions"><button class="btn secondary" value="close">Fechar</button></div>
    </form>`;
}

export function openListDialog(movie) {
  const dialog = document.getElementById('list-dialog');
  current = movie;
  render(dialog);

  if (!dialog.dataset.bound) {
    dialog.dataset.bound = '1';
    dialog.addEventListener('change', (e) => {
      const cb = e.target.closest('input[data-list]');
      if (!cb) return;
      if (cb.checked) addToList(cb.dataset.list, current);
      else removeFromList(cb.dataset.list, current.id);
      render(dialog);
    });
    const create = () => {
      const input = dialog.querySelector('#new-list-name');
      try {
        const list = createList(input.value);
        addToList(list.id, current);
        toast(`Lista "${list.name}" criada`);
        render(dialog);
      } catch (err) {
        toast(err.message, 'error');
      }
    };
    dialog.addEventListener('click', (e) => { if (e.target.id === 'new-list-btn') create(); });
    dialog.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.id === 'new-list-name') { e.preventDefault(); create(); }
    });
  }
  dialog.showModal();
}
