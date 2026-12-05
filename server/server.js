// CineScope — servidor local: proxy TMDB + arquivos estáticos.
// Sem dependências externas. Requer Node.js 18+ (fetch nativo).
// Na Vercel, este arquivo não é usado: veja api/tmdb.js e vercel.json.

import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createProxy, configFromEnv, SECURITY_HEADERS } from './proxy.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

loadEnv(path.join(ROOT, '.env'));

/** Carrega um arquivo .env simples (CHAVE=valor) sem sobrescrever variáveis já definidas. */
function loadEnv(file) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};

export function createServer(options = {}) {
  const cfg = configFromEnv({ publicDir: path.join(ROOT, 'public'), ...options });
  const proxy = createProxy(cfg);

  async function serveStatic(req, res, url) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return sendJson(res, 405, { error: 'Método não permitido.' });
    let rel;
    try { rel = decodeURIComponent(url.pathname); } catch { return sendText(res, 400, 'Requisição inválida'); }
    if (rel.includes('\0')) return sendText(res, 400, 'Requisição inválida');
    if (rel.endsWith('/')) rel += 'index.html';

    const base = path.resolve(cfg.publicDir);
    const file = path.resolve(base, '.' + path.posix.normalize(rel));
    if (file !== base && !file.startsWith(base + path.sep)) return sendText(res, 403, 'Proibido');

    try {
      const info = await stat(file);
      if (!info.isFile()) return sendText(res, 404, 'Não encontrado');
      const body = await readFile(file);
      const ext = path.extname(file).toLowerCase();
      res.writeHead(200, {
        ...SECURITY_HEADERS,
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
      });
      res.end(req.method === 'HEAD' ? undefined : body);
    } catch {
      sendText(res, 404, 'Não encontrado');
    }
  }

  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname === '/api/health') {
        return sendJson(res, 200, { ok: true, tmdbConfigured: proxy.isConfigured() });
      }
      if (url.pathname.startsWith('/api/tmdb/')) {
        const r = await proxy.handle(req.method, url.pathname.slice('/api/tmdb'.length), url.searchParams, req.socket.remoteAddress);
        res.writeHead(r.status, { ...SECURITY_HEADERS, ...r.headers });
        return res.end(r.body);
      }
      if (url.pathname.startsWith('/api/')) return sendJson(res, 404, { error: 'Rota não encontrada.' });
      return await serveStatic(req, res, url);
    } catch (err) {
      console.error('[server] erro interno:', err.message);
      if (!res.headersSent) sendJson(res, 500, { error: 'Erro interno do servidor.' });
    }
  });
}

function sendJson(res, status, obj) {
  res.writeHead(status, { ...SECURITY_HEADERS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}
function sendText(res, status, text) {
  res.writeHead(status, { ...SECURITY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(text);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const port = Number(process.env.PORT) || 3000;
  const host = process.env.HOST || '0.0.0.0';
  createServer().listen(port, host, () => {
    console.log(`CineScope rodando em http://localhost:${port}`);
    if (!process.env.TMDB_API_KEY && !process.env.TMDB_READ_TOKEN) {
      console.warn('ATENÇÃO: nenhuma credencial do TMDB definida. Copie .env.example para .env e preencha.');
    }
  });
}
