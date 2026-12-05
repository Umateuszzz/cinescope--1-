// Testes automatizados do proxy (node --test). Usam um "TMDB falso" local
// APENAS para verificar o comportamento do proxy (segurança, erros, cache).
// A aplicação em si nunca usa dados simulados.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createServer } from '../server/server.js';

let upstream; let upstreamUrl; let app; let appUrl; let lastUpstreamRequest;
let upstreamMode = 'ok';

function listen(server) {
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${server.address().port}`)));
}

before(async () => {
  upstream = http.createServer((req, res) => {
    lastUpstreamRequest = { url: req.url, auth: req.headers.authorization };
    if (upstreamMode === 'unauthorized') {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ status_code: 7, status_message: 'Invalid API key: You must be granted a valid key.' }));
    }
    if (upstreamMode === 'notfound') {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ status_message: 'The resource you requested could not be found.' }));
    }
    res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'leak=1' });
    res.end(JSON.stringify({ page: 1, results: [], total_pages: 0, total_results: 0 }));
  });
  upstreamUrl = await listen(upstream);
  app = createServer({ upstream: `${upstreamUrl}/3`, apiKey: 'SECRET_KEY_123', readToken: '', rateLimit: 1000 });
  appUrl = await listen(app);
});

after(() => { app.close(); upstream.close(); });

test('health informa se a credencial está configurada', async () => {
  const r = await fetch(`${appUrl}/api/health`);
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { ok: true, tmdbConfigured: true });
});

test('proxy repassa endpoint permitido e injeta a chave somente no upstream', async () => {
  upstreamMode = 'ok';
  const r = await fetch(`${appUrl}/api/tmdb/movie/popular?page=2&language=pt-BR`);
  assert.equal(r.status, 200);
  const text = await r.text();
  assert.ok(!text.includes('SECRET_KEY_123'), 'a chave não pode aparecer na resposta');
  assert.equal(r.headers.get('set-cookie'), null, 'cabeçalhos do upstream não são repassados');
  assert.match(lastUpstreamRequest.url, /api_key=SECRET_KEY_123/);
  assert.match(lastUpstreamRequest.url, /page=2/);
});

test('parâmetros não permitidos (ex.: api_key do cliente) são descartados', async () => {
  upstreamMode = 'ok';
  await fetch(`${appUrl}/api/tmdb/search/movie?query=matrix&api_key=HACK&include_adult=true&foo=bar`);
  assert.ok(!lastUpstreamRequest.url.includes('HACK'));
  assert.ok(!lastUpstreamRequest.url.includes('foo=bar'));
  assert.match(lastUpstreamRequest.url, /include_adult=false/);
});

test('respostas repetidas vêm do cache do servidor', async () => {
  upstreamMode = 'ok';
  const a = await fetch(`${appUrl}/api/tmdb/genre/movie/list?language=en-US`);
  const b = await fetch(`${appUrl}/api/tmdb/genre/movie/list?language=en-US`);
  assert.equal(a.headers.get('x-cache'), 'MISS');
  assert.equal(b.headers.get('x-cache'), 'HIT');
});

test('endpoint fora da lista de permissão retorna 404', async () => {
  for (const p of ['/api/tmdb/account', '/api/tmdb/movie/abc', '/api/tmdb/authentication/token/new', '/api/tmdb/movie/1/../../account']) {
    const r = await fetch(`${appUrl}${p}`);
    assert.equal(r.status, 404, p);
  }
});

test('erro 401 do TMDB vira 502 sem vazar detalhes da chave', async () => {
  upstreamMode = 'unauthorized';
  const r = await fetch(`${appUrl}/api/tmdb/movie/top_rated?page=7`);
  assert.equal(r.status, 502);
  const body = await r.json();
  assert.equal(body.error, 'Credencial do TMDB inválida no servidor.');
});

test('404 do TMDB é repassado como 404', async () => {
  upstreamMode = 'notfound';
  const r = await fetch(`${appUrl}/api/tmdb/movie/999999999`);
  assert.equal(r.status, 404);
});

test('TMDB inacessível retorna 502 com mensagem clara', async () => {
  const down = createServer({ upstream: 'http://127.0.0.1:1/3', apiKey: 'x', timeoutMs: 2000 });
  const url = await listen(down);
  const r = await fetch(`${url}/api/tmdb/movie/popular`);
  assert.equal(r.status, 502);
  assert.match((await r.json()).error, /Não foi possível contatar o TMDB/);
  down.close();
});

test('sem credencial configurada retorna 503', async () => {
  const noKey = createServer({ upstream: `${upstreamUrl}/3`, apiKey: '', readToken: '' });
  const url = await listen(noKey);
  const r = await fetch(`${url}/api/tmdb/movie/popular`);
  assert.equal(r.status, 503);
  noKey.close();
});

test('token v4 é enviado como Bearer, não na URL', async () => {
  upstreamMode = 'ok';
  const v4 = createServer({ upstream: `${upstreamUrl}/3`, apiKey: '', readToken: 'TOKEN_V4' });
  const url = await listen(v4);
  await fetch(`${url}/api/tmdb/movie/upcoming?page=3`);
  assert.equal(lastUpstreamRequest.auth, 'Bearer TOKEN_V4');
  assert.ok(!lastUpstreamRequest.url.includes('TOKEN_V4'));
  v4.close();
});

test('limite de requisições retorna 429', async () => {
  upstreamMode = 'ok';
  const limited = createServer({ upstream: `${upstreamUrl}/3`, apiKey: 'x', rateLimit: 2 });
  const url = await listen(limited);
  const statuses = [];
  for (let i = 0; i < 3; i++) statuses.push((await fetch(`${url}/api/tmdb/movie/popular?page=${i + 1}`)).status);
  assert.deepEqual(statuses, [200, 200, 429]);
  limited.close();
});

test('arquivos estáticos e proteção contra path traversal', async () => {
  const index = await fetch(`${appUrl}/`);
  assert.equal(index.status, 200);
  assert.match(index.headers.get('content-type'), /text\/html/);
  assert.ok(index.headers.get('content-security-policy'));
  const js = await fetch(`${appUrl}/js/app.js`);
  assert.match(js.headers.get('content-type'), /javascript/);
  for (const p of ['/%2e%2e/server/server.js', '/..%2f..%2fpackage.json', '/%2e%2e%2f.env']) {
    const r = await fetch(`${appUrl}${p}`);
    assert.ok([403, 404].includes(r.status), `${p} -> ${r.status}`);
    assert.ok(!(await r.text()).includes('createServer'));
  }
});
