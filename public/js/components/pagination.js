import { TMDB_MAX_PAGE } from '../config.js';

/** Paginação com links (funciona com voltar/avançar do navegador). */
export function paginationHTML({ page, totalPages, hrefFor }) {
  const total = Math.min(totalPages || 1, TMDB_MAX_PAGE);
  if (total <= 1) return '';
  const pages = new Set([1, total, page - 1, page, page + 1].filter((p) => p >= 1 && p <= total));
  const sorted = [...pages].sort((a, b) => a - b);

  let items = '';
  let prev = 0;
  for (const p of sorted) {
    if (p - prev > 1) items += '<span class="page-gap">…</span>';
    items += p === page
      ? `<span class="page-link current" aria-current="page">${p}</span>`
      : `<a class="page-link" href="${hrefFor(p)}">${p}</a>`;
    prev = p;
  }
  const prevLink = page > 1
    ? `<a class="page-link" href="${hrefFor(page - 1)}" aria-label="Página anterior">‹ Anterior</a>`
    : '<span class="page-link disabled">‹ Anterior</span>';
  const nextLink = page < total
    ? `<a class="page-link" href="${hrefFor(page + 1)}" aria-label="Próxima página">Próxima ›</a>`
    : '<span class="page-link disabled">Próxima ›</span>';

  return `<nav class="pagination" aria-label="Paginação">${prevLink}${items}${nextLink}</nav>`;
}
