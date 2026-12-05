// Função serverless da Vercel: proxy TMDB.
// O vercel.json reescreve /api/tmdb/<caminho> para /api/tmdb?path=<caminho>.
// A credencial vem das Environment Variables do projeto na Vercel (nunca do navegador).
import { createProxy, configFromEnv } from '../server/proxy.js';

const proxy = createProxy(configFromEnv());

export default async function handler(req, res) {
  const url = new URL(req.url, 'http://localhost');
  let tmdbPath;
  if (url.searchParams.has('path')) {
    tmdbPath = '/' + String(url.searchParams.get('path')).replace(/^\/+/, '');
    url.searchParams.delete('path');
  } else {
    // Caso a plataforma entregue a URL original, sem reescrita.
    tmdbPath = url.pathname.replace(/^\/api\/tmdb/, '') || '/';
  }
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress || 'unknown';

  try {
    const r = await proxy.handle(req.method, tmdbPath, url.searchParams, ip);
    res.writeHead(r.status, r.headers);
    res.end(r.body);
  } catch (err) {
    console.error('[api/tmdb] erro interno:', err.message);
    res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ error: 'Erro interno do servidor.' }));
  }
}
