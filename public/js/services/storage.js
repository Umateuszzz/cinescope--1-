// Persistência local (MVP): favoritos, listas, histórico, comparação e preferências.
import { COMPARE_MAX, HISTORY_MAX } from '../config.js';

const KEYS = {
  favorites: 'cs:favorites',
  lists: 'cs:lists',
  history: 'cs:history',
  compare: 'cs:compare',
  prefs: 'cs:prefs',
};

function read(key, fallback) {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return v ?? fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new CustomEvent('cs:store', { detail: { key } }));
    return true;
  } catch {
    window.dispatchEvent(new CustomEvent('cs:store-error'));
    return false;
  }
}

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/** Guarda só os campos reais necessários para exibir o cartão (dados vindos do TMDB). */
export function snapshot(m) {
  return {
    id: m.id,
    title: m.title || m.original_title || '',
    poster_path: m.poster_path ?? null,
    release_date: m.release_date || '',
    vote_average: typeof m.vote_average === 'number' ? m.vote_average : null,
    vote_count: typeof m.vote_count === 'number' ? m.vote_count : null,
  };
}

// ---------- Preferências ----------
const DEFAULT_PREFS = { language: 'pt-BR', lastFilters: {} };
export function getPrefs() {
  return { ...DEFAULT_PREFS, ...read(KEYS.prefs, {}) };
}
export function setPrefs(patch) {
  return write(KEYS.prefs, { ...getPrefs(), ...patch });
}

// ---------- Favoritos ----------
export function getFavorites() {
  return read(KEYS.favorites, []);
}
export function isFavorite(id) {
  return getFavorites().some((f) => f.id === id);
}
/** Alterna favorito. Retorna true se ficou favoritado. */
export function toggleFavorite(movie) {
  const favs = getFavorites();
  const idx = favs.findIndex((f) => f.id === movie.id);
  if (idx >= 0) {
    favs.splice(idx, 1);
    write(KEYS.favorites, favs);
    return false;
  }
  favs.unshift({ ...snapshot(movie), addedAt: Date.now() });
  write(KEYS.favorites, favs);
  return true;
}
export function clearFavorites() {
  write(KEYS.favorites, []);
}

// ---------- Listas personalizadas ----------
export function getLists() {
  return read(KEYS.lists, []);
}
export function createList(name) {
  const clean = String(name || '').trim().slice(0, 60);
  if (!clean) throw new Error('Informe um nome para a lista.');
  const lists = getLists();
  if (lists.some((l) => l.name.toLowerCase() === clean.toLowerCase())) {
    throw new Error('Já existe uma lista com esse nome.');
  }
  const list = { id: uid(), name: clean, createdAt: Date.now(), movies: [] };
  lists.push(list);
  write(KEYS.lists, lists);
  return list;
}
export function renameList(id, name) {
  const clean = String(name || '').trim().slice(0, 60);
  if (!clean) throw new Error('Informe um nome para a lista.');
  const lists = getLists();
  if (lists.some((l) => l.id !== id && l.name.toLowerCase() === clean.toLowerCase())) {
    throw new Error('Já existe uma lista com esse nome.');
  }
  const list = lists.find((l) => l.id === id);
  if (list) {
    list.name = clean;
    write(KEYS.lists, lists);
  }
}
export function deleteList(id) {
  write(KEYS.lists, getLists().filter((l) => l.id !== id));
}
export function listHasMovie(listId, movieId) {
  return getLists().find((l) => l.id === listId)?.movies.some((m) => m.id === movieId) ?? false;
}
export function addToList(listId, movie) {
  const lists = getLists();
  const list = lists.find((l) => l.id === listId);
  if (!list || list.movies.some((m) => m.id === movie.id)) return;
  list.movies.unshift({ ...snapshot(movie), addedAt: Date.now() });
  write(KEYS.lists, lists);
}
export function removeFromList(listId, movieId) {
  const lists = getLists();
  const list = lists.find((l) => l.id === listId);
  if (!list) return;
  list.movies = list.movies.filter((m) => m.id !== movieId);
  write(KEYS.lists, lists);
}

// ---------- Histórico de consultas ----------
export function getHistory() {
  return read(KEYS.history, []);
}
/** entry: { type: 'search', query, total } | { type: 'view', movie } */
export function addHistory(entry) {
  let items = getHistory();
  if (entry.type === 'search') {
    const q = entry.query.trim();
    items = items.filter((i) => !(i.type === 'search' && i.query.toLowerCase() === q.toLowerCase()));
    items.unshift({ id: uid(), type: 'search', query: q, total: entry.total ?? null, at: Date.now() });
  } else if (entry.type === 'view') {
    items = items.filter((i) => !(i.type === 'view' && i.movie.id === entry.movie.id));
    items.unshift({ id: uid(), type: 'view', movie: snapshot(entry.movie), at: Date.now() });
  }
  write(KEYS.history, items.slice(0, HISTORY_MAX));
}
export function removeHistoryItem(id) {
  write(KEYS.history, getHistory().filter((i) => i.id !== id));
}
export function clearHistory(type) {
  write(KEYS.history, type ? getHistory().filter((i) => i.type !== type) : []);
}

// ---------- Comparação ----------
export function getCompare() {
  return read(KEYS.compare, []);
}
export function inCompare(id) {
  return getCompare().some((m) => m.id === id);
}
/** Retorna { added: boolean, error?: string } */
export function toggleCompare(movie) {
  const items = getCompare();
  const idx = items.findIndex((m) => m.id === movie.id);
  if (idx >= 0) {
    items.splice(idx, 1);
    write(KEYS.compare, items);
    return { added: false };
  }
  if (items.length >= COMPARE_MAX) {
    return { added: false, error: `Você pode comparar no máximo ${COMPARE_MAX} filmes.` };
  }
  items.push(snapshot(movie));
  write(KEYS.compare, items);
  return { added: true };
}
export function clearCompare() {
  write(KEYS.compare, []);
}
