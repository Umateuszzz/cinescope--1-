// Estados de interface: carregando, erro (com "tentar novamente") e vazio.
import { esc } from '../utils/dom.js';

export function loadingHTML(label = 'Carregando...') {
  return `<div class="state" role="status" aria-live="polite"><span class="spinner" aria-hidden="true"></span><span>${esc(label)}</span></div>`;
}

export function skeletonRowHTML(n = 8) {
  return `<div class="row" aria-hidden="true">${'<div class="card skeleton"></div>'.repeat(n)}</div>`;
}

export function emptyHTML(message, hint = '') {
  return `<div class="state empty"><p>${esc(message)}</p>${hint ? `<p class="muted">${hint}</p>` : ''}</div>`;
}

/** Erro real exibido ao usuário. Nunca substituímos por dados simulados. */
export function errorElement(message, onRetry) {
  const div = document.createElement('div');
  div.className = 'state error';
  div.setAttribute('role', 'alert');
  div.innerHTML = `<p><strong>Não foi possível carregar os dados.</strong></p><p class="muted">${esc(message || 'Erro desconhecido.')}</p>`;
  if (onRetry) {
    const btn = document.createElement('button');
    btn.className = 'btn';
    btn.type = 'button';
    btn.textContent = 'Tentar novamente';
    btn.addEventListener('click', onRetry);
    div.append(btn);
  }
  return div;
}
