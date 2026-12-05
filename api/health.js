// Função serverless da Vercel: verifica se a credencial do TMDB está configurada.
export default function handler(req, res) {
  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify({ ok: true, tmdbConfigured: Boolean(process.env.TMDB_READ_TOKEN || process.env.TMDB_API_KEY) }));
}
