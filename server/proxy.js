// Lógica do proxy TMDB, compartilhada entre o servidor local (server.js)
// e a função serverless da Vercel (api/tmdb.js).

// Endpoints do TMDB liberados pelo proxy (lista de permissão).
const ALLOWED_PATHS = [
  /^\/movie\/(popular|top_rated|now_playing|upcoming)$/,
  /^\/trending\/movie\/(day|week)$/,
  /^\/search\/movie$/,
  /^\/discover\/movie$/,
  /^\/genre\/movie\/list$/,
  /^\/movie\/\d{1,10}$/,
  /^\/movie\/\d{1,10}\/recommendations$/,
];

// Parâmetros de query aceitos. Qualquer outro (inclusive api_key) é descartado.
const ALLOWED_PARAMS = new Set([
  'language', 'page', 'query', 'region', 'year', 'primary_release_year',
  'with_genres', 'vote_average.gte', 'vote_average.lte', 'vote_count.gte',
  'sort_by', 'append_to_response', 'include_video_language',
]);

export const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': [
    "default-src 'self'",
    "img-src 'self' data: https://image.tmdb.org",
    "script-src 'self' https://cdn.jsdelivr.net",
    "style-src 'self' 'unsafe-inline'",
    "connect-src 'self'",
    'frame-src https://www.youtube-nocookie.com',
    "object-src 'none'",
    "base-uri 'self'",
  ].join('; '),
};

export function configFromEnv(overrides = {}) {
  return {
    apiKey: process.env.TMDB_API_KEY || '',
    readToken: process.env.TMDB_READ_TOKEN || '',
    upstream: (process.env.TMDB_BASE_URL || 'https://api.themoviedb.org/3').replace(/\/$/, ''),
    rateLimit: Number(process.env.RATE_LIMIT_PER_MIN) || 120,
    cacheTtlMs: 5 * 60 * 1000,
    cacheMax: 500,
    timeoutMs: 10000,
    ...overrides,
  };
}

const json = (status, obj, extra = {}) => ({
  status,
  body: JSON.stringify(obj),
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra },
});

/**
 * Cria o proxy. handle() devolve { status, body, headers } e não depende do servidor HTTP,
 * por isso funciona tanto no Node puro quanto na Vercel.
 */
export function createProxy(cfg) {
  const cache = new Map(); // chave -> { exp, body }
  const hits = new Map();  // ip -> { count, reset }

  function rateLimited(ip) {
    const now = Date.now();
    const entry = hits.get(ip);
    if (!entry || entry.reset < now) {
      hits.set(ip, { count: 1, reset: now + 60_000 });
      if (hits.size > 5000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
      return false;
    }
    entry.count += 1;
    return entry.count > cfg.rateLimit;
  }

  // s-maxage permite que a CDN (ex.: Vercel) também guarde a resposta por 5 minutos.
  const okHeaders = (state) => ({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'public, max-age=300, s-maxage=300',
    'X-Cache': state,
  });

  async function handle(method, tmdbPath, searchParams, ip = 'unknown') {
    if (method !== 'GET') return json(405, { error: 'Método não permitido.' });
    if (!ALLOWED_PATHS.some((re) => re.test(tmdbPath))) return json(404, { error: 'Endpoint não permitido.' });
    if (!cfg.apiKey && !cfg.readToken) {
      return json(503, { error: 'Servidor sem credencial do TMDB. Defina TMDB_READ_TOKEN ou TMDB_API_KEY.' });
    }
    if (rateLimited(ip)) return json(429, { error: 'Muitas requisições. Aguarde um minuto.' });

    const params = new URLSearchParams();
    for (const [k, v] of searchParams) {
      if (ALLOWED_PARAMS.has(k) && v.length <= 200) params.set(k, v);
    }
    if (tmdbPath === '/search/movie' || tmdbPath === '/discover/movie') params.set('include_adult', 'false');
    params.sort();

    const cacheKey = `${tmdbPath}?${params}`;
    const hit = cache.get(cacheKey);
    if (hit && hit.exp > Date.now()) return { status: 200, body: hit.body, headers: okHeaders('HIT') };

    const upstreamParams = new URLSearchParams(params);
    const headers = { Accept: 'application/json' };
    if (cfg.readToken) headers.Authorization = `Bearer ${cfg.readToken}`;
    else upstreamParams.set('api_key', cfg.apiKey);

    let res;
    try {
      res = await fetch(`${cfg.upstream}${tmdbPath}?${upstreamParams}`, {
        headers,
        signal: AbortSignal.timeout(cfg.timeoutMs),
      });
    } catch (err) {
      console.error(`[proxy] falha ao contatar TMDB em ${tmdbPath}: ${err.name}`);
      return json(502, { error: 'Não foi possível contatar o TMDB. Tente novamente.' });
    }

    const text = await res.text();
    if (!res.ok) {
      let message = `O TMDB respondeu com erro ${res.status}.`;
      try { message = JSON.parse(text).status_message || message; } catch { /* corpo não-JSON */ }
      const map = { 401: 502, 404: 404, 422: 400, 429: 429 };
      if (res.status === 401) message = 'Credencial do TMDB inválida no servidor.';
      console.error(`[proxy] TMDB ${res.status} em ${tmdbPath}`);
      return json(map[res.status] || 502, { error: message });
    }

    if (cfg.cacheTtlMs > 0) {
      if (cache.size >= cfg.cacheMax) cache.delete(cache.keys().next().value);
      cache.set(cacheKey, { exp: Date.now() + cfg.cacheTtlMs, body: text });
    }
    return { status: 200, body: text, headers: okHeaders('MISS') };
  }

  return { handle, isConfigured: () => Boolean(cfg.apiKey || cfg.readToken) };
}
