// Testa a função serverless da Vercel (api/tmdb.js) com um "TMDB falso" local.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

let upstream; let fn; let fnUrl; let last;

const listen = (s) => new Promise((r) => s.listen(0, '127.0.0.1', () => r(`http://127.0.0.1:${s.address().port}`)));

before(async () => {
  upstream = http.createServer((req, res) => {
    last = { url: req.url, auth: req.headers.authorization };
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ page: 1, results: [] }));
  });
  const upUrl = await listen(upstream);
  // A função lê o ambiente ao ser carregada, como na Vercel.
  process.env.TMDB_BASE_URL = `${upUrl}/3`;
  process.env.TMDB_READ_TOKEN = 'VERCEL_TOKEN';
  const { default: handler } = await import('../api/tmdb.js');
  fn = http.createServer(handler);
  fnUrl = await listen(fn);
});

after(() => { fn.close(); upstream.close(); });

test('URL reescrita pelo vercel.json (?path=) é repassada ao TMDB', async () => {
  const r = await fetch(`${fnUrl}/api/tmdb?path=movie/popular&page=2&language=pt-BR`);
  assert.equal(r.status, 200);
  assert.match(r.headers.get('cache-control'), /s-maxage=300/);
  assert.match(last.url, /^\/3\/movie\/popular\?/);
  assert.match(last.url, /page=2/);
  assert.ok(!last.url.includes('path='), 'o parâmetro path não vai para o TMDB');
  assert.equal(last.auth, 'Bearer VERCEL_TOKEN');
  assert.ok(!(await r.text()).includes('VERCEL_TOKEN'));
});

test('URL original (sem reescrita) também funciona', async () => {
  const r = await fetch(`${fnUrl}/api/tmdb/movie/550?language=en-US`);
  assert.equal(r.status, 200);
  assert.match(last.url, /^\/3\/movie\/550\?/);
});

test('endpoint fora da lista é bloqueado na função', async () => {
  for (const p of ['account', '../account', 'movie/1/../../account']) {
    const r = await fetch(`${fnUrl}/api/tmdb?path=${encodeURIComponent(p)}`);
    assert.equal(r.status, 404, p);
  }
});
