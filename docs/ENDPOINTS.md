# Endpoints

## Endpoints do proxy (backend CineScope)

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/health` | `{"ok":true,"tmdbConfigured":bool}`. Informa se o servidor está no ar e se há credencial. |
| GET | `/api/tmdb/<caminho TMDB>` | Repassa ao TMDB v3 apenas os caminhos da tabela abaixo. |

**Parâmetros aceitos:** `language`, `page`, `query`, `region`, `year`, `primary_release_year`, `with_genres`, `vote_average.gte`, `vote_average.lte`, `vote_count.gte`, `sort_by`, `append_to_response` e `include_video_language`. Os demais são descartados.

**Credencial:** o servidor envia `Authorization: Bearer <TMDB_READ_TOKEN>` ou acrescenta `api_key=<TMDB_API_KEY>`. A credencial nunca chega ao navegador.

**Códigos de resposta:**

| Código | Situação |
|---|---|
| 200 | Sucesso. O cabeçalho `X-Cache` vale `HIT` ou `MISS`. |
| 400 | Parâmetros inválidos (o TMDB respondeu 422). |
| 404 | Endpoint não permitido, ou recurso inexistente no TMDB. |
| 429 | Limite de requisições do proxy ou do TMDB atingido. |
| 502 | TMDB inacessível, erro do TMDB ou credencial inválida. |
| 503 | Servidor sem credencial configurada. |

Os erros vêm sempre no formato `{"error":"mensagem"}`.

## Endpoints do TMDB utilizados

Base: `https://api.themoviedb.org/3`. Documentação: <https://developer.themoviedb.org/reference>

| Endpoint | Uso no CineScope | Parâmetros enviados | Função em `services/tmdb.js` |
|---|---|---|---|
| `GET /trending/movie/week` | Início ("Em alta" e destaque) e Explorar (`list=trending`) | `language`, `page` | `tmdb.trending()` |
| `GET /movie/popular` | Início e Explorar (`list=popular`) | `language`, `page` | `tmdb.popular()` |
| `GET /movie/now_playing` | Início ("Lançamentos") e Explorar | `language`, `page` | `tmdb.nowPlaying()` |
| `GET /movie/upcoming` | Início ("Em breve") e Explorar | `language`, `page` | `tmdb.upcoming()` |
| `GET /movie/top_rated` | Explorar (`list=top_rated`) | `language`, `page` | `tmdb.topRated()` |
| `GET /search/movie` | Busca global e busca da comparação | `query`, `page`, `primary_release_year`, `language` (`include_adult=false` imposto pelo proxy) | `tmdb.search()` |
| `GET /discover/movie` | Explorar com filtros | `with_genres`, `primary_release_year`, `vote_average.gte`, `sort_by`, `page`, `language` | `tmdb.discover()` |
| `GET /genre/movie/list` | Opções do filtro de gênero | `language` | `tmdb.genres()` |
| `GET /movie/{id}` | Página de detalhes e comparação | `append_to_response=credits,videos,recommendations`, `include_video_language=<idioma>,en,null`, `language` | `tmdb.details()` |
| `GET /movie/{id}/recommendations` | Início ("Porque você favoritou/viu...") | `language`, `page` | `tmdb.recommendations()` |

Comportamentos adicionais:

- **`/discover/movie`:** ao ordenar ou filtrar por nota, o app adiciona `vote_count.gte=100`, para evitar filmes com pouquíssimos votos no topo.
- **`/movie/{id}`:** se a sinopse vier vazia no idioma escolhido, o app busca a sinopse em `en-US` e a marca como "(em inglês)".

### Imagens

As imagens vêm de `https://image.tmdb.org/t/p/{tamanho}{caminho}` e não precisam de chave. Tamanhos usados:

| Imagem | Tamanhos |
|---|---|
| Pôster | `w342` (cartões), `w500` (detalhes), `w185` e `w92` (comparação e histórico) |
| Backdrop | `w1280` |
| Elenco | `w185` |

### Vídeos

O app escolhe, nesta ordem: o trailer oficial do YouTube; qualquer trailer; um teaser. O vídeo é incorporado via `https://www.youtube-nocookie.com/embed/{key}`.
