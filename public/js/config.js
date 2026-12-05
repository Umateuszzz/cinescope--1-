// Configurações do frontend. Nenhuma credencial aqui: tudo passa pelo proxy /api/tmdb.
export const API_BASE = '/api/tmdb';
export const IMG_BASE = 'https://image.tmdb.org/t/p';

// Validade do cache do cliente, em milissegundos.
export const CACHE_TTL = {
  list: 30 * 60 * 1000,        // listas (populares, tendências...)
  search: 10 * 60 * 1000,      // resultados de busca e filtros
  details: 6 * 60 * 60 * 1000, // detalhes de filme
  genres: 24 * 60 * 60 * 1000, // lista de gêneros
};

export const SEARCH_DEBOUNCE_MS = 400;
export const SEARCH_MIN_CHARS = 2;
export const COMPARE_MAX = 3;
export const HISTORY_MAX = 50;
export const TMDB_MAX_PAGE = 500; // o TMDB não retorna páginas acima de 500

export const LANGUAGES = [
  { code: 'pt-BR', label: 'Português (BR)' },
  { code: 'en-US', label: 'English (US)' },
  { code: 'es-ES', label: 'Español' },
];
