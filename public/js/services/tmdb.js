// Cliente da API do TMDB (via proxy do backend). Fetch + async/await + cache com validade.
import { API_BASE, CACHE_TTL } from '../config.js';
import { getCached, setCached } from './cache.js';
import { getPrefs } from './storage.js';

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

const FRIENDLY = {
  0: 'Sem conexão com o servidor. Verifique sua internet e tente novamente.',
  404: 'Conteúdo não encontrado no TMDB.',
  429: 'Muitas requisições em pouco tempo. Aguarde alguns segundos.',
};

async function request(path, params = {}, { ttl = CACHE_TTL.list, signal, language } = {}) {
  const qs = new URLSearchParams();
  qs.set('language', language || getPrefs().language);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
  }
  qs.sort();
  const url = `${API_BASE}${path}?${qs}`;

  const cached = getCached(url);
  if (cached) return cached;

  let res;
  try {
    res = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError(FRIENDLY[0], 0);
  }

  let body = null;
  try { body = await res.json(); } catch { /* corpo inválido */ }

  if (!res.ok) {
    const msg = FRIENDLY[res.status] || body?.error || `Erro ${res.status} ao consultar o TMDB.`;
    throw new ApiError(msg, res.status);
  }
  if (!body) throw new ApiError('Resposta inválida do servidor.', res.status);

  setCached(url, body, ttl);
  return body;
}

export const tmdb = {
  popular: (page = 1, opts) => request('/movie/popular', { page }, opts),
  topRated: (page = 1, opts) => request('/movie/top_rated', { page }, opts),
  nowPlaying: (page = 1, opts) => request('/movie/now_playing', { page }, opts),
  upcoming: (page = 1, opts) => request('/movie/upcoming', { page }, opts),
  trending: (window = 'week', page = 1, opts) => request(`/trending/movie/${window}`, { page }, opts),

  search: (query, { page = 1, year } = {}, opts = {}) =>
    request('/search/movie', { query, page, primary_release_year: year }, { ttl: CACHE_TTL.search, ...opts }),

  /** filters: { genre, year, rating, sort } */
  discover: (filters = {}, page = 1, opts = {}) => {
    const sort = filters.sort || 'popularity.desc';
    const params = {
      page,
      sort_by: sort,
      with_genres: filters.genre,
      primary_release_year: filters.year,
      'vote_average.gte': filters.rating,
    };
    // Evita filmes com pouquíssimos votos no topo ao ordenar/filtrar por nota.
    if (sort.startsWith('vote_average') || filters.rating) params['vote_count.gte'] = 100;
    return request('/discover/movie', params, { ttl: CACHE_TTL.search, ...opts });
  },

  genres: (opts = {}) => request('/genre/movie/list', {}, { ttl: CACHE_TTL.genres, ...opts }),

  details: (id, opts = {}) => {
    const lang = (opts.language || getPrefs().language).split('-')[0];
    return request(
      `/movie/${id}`,
      { append_to_response: 'credits,videos,recommendations', include_video_language: `${lang},en,null` },
      { ttl: CACHE_TTL.details, ...opts },
    );
  },

  recommendations: (id, page = 1, opts) => request(`/movie/${id}/recommendations`, { page }, opts),
};

/** Mapeia o nome de uma "lista" usada nas rotas para a função correspondente. */
export const CATEGORY_LISTS = {
  trending: { title: 'Em alta esta semana', fetch: (p, o) => tmdb.trending('week', p, o) },
  popular: { title: 'Populares', fetch: (p, o) => tmdb.popular(p, o) },
  now_playing: { title: 'Lançamentos nos cinemas', fetch: (p, o) => tmdb.nowPlaying(p, o) },
  upcoming: { title: 'Em breve', fetch: (p, o) => tmdb.upcoming(p, o) },
  top_rated: { title: 'Mais bem avaliados', fetch: (p, o) => tmdb.topRated(p, o) },
};
