# CineScope

CineScope é uma plataforma de catálogo, pesquisa e descoberta de filmes. Os dados vêm do **TMDB (The Movie Database)**.

- O frontend é feito em **HTML5, CSS3 e JavaScript puro**, com ES Modules e sem frameworks nem etapa de build.
- O backend é um **proxy Node.js sem dependências**, que protege a credencial do TMDB.

> Este produto usa a API do TMDB, mas não é endossado nem certificado pelo TMDB.

---

## Funcionalidades

| Recurso | Onde |
|---|---|
| Início com destaque, tendências, populares, lançamentos, "em breve" e recomendações personalizadas | `#/` |
| Pesquisa com debounce de 400 ms; a requisição anterior é cancelada a cada nova digitação | cabeçalho → `#/explore?q=` |
| Filtros por gênero, ano, avaliação mínima e popularidade/ordenação | `#/explore` |
| Paginação com links (funciona com voltar/avançar do navegador) | Explorar e busca |
| Detalhes: pôster, backdrop, sinopse, elenco, gêneros, duração, nota, direção, orçamento, bilheteria, trailer e recomendações | `#/movie/:id` |
| Favoritos persistentes, com ordenação | `#/favorites` |
| Listas personalizadas: criar, renomear, excluir, adicionar e remover filmes | `#/lists` e o botão ＋ |
| Histórico de buscas e de filmes visualizados | `#/history` |
| Comparação de 2 a 3 filmes: tabela e gráficos com Chart.js | `#/compare` e o botão ⇄ |
| Preferência de idioma (pt-BR, en-US, es-ES) | rodapé |

Detalhes técnicos:

- **Carregamento e erros:** cada seção tem estado de carregamento (spinner ou skeleton), mensagem de erro com botão "Tentar novamente" e estado vazio.
- **Imagens alternativas:** quando falta pôster ou foto, ou quando a imagem quebra, entra um SVG local. Backdrops com falha são ocultados.
- **Cache com validade:** no cliente fica em memória e no LocalStorage, com TTL por tipo de dado. No servidor fica em memória por 5 minutos.
- **Falhas da API:** quando a API falha, a tela mostra o erro real. **Nenhum dado é simulado.**

## Arquitetura

```
Navegador (Vanilla JS) ──fetch──▶ /api/tmdb/* (proxy Node) ──▶ api.themoviedb.org/3
        │                               └─ injeta a credencial (somente no servidor)
        └─ <img> ───────────────────────────────────────────▶ image.tmdb.org (público)
```

O proxy tem estas proteções:

- **Lista de endpoints permitidos:** qualquer outro endpoint recebe 404.
- **Lista de parâmetros permitidos:** um `api_key` enviado pelo cliente é descartado.
- **`include_adult=false` forçado** na busca e na descoberta.
- **Limite de requisições por IP:** 120 por minuto por padrão.
- **Timeout:** 10 s por chamada ao TMDB.
- **Erros normalizados:** o servidor nunca repassa a chave nem os cabeçalhos do TMDB.
- **Cabeçalhos de segurança:** CSP, nosniff e frame-options.
- **Proteção contra path traversal** nos arquivos estáticos.

## Estrutura de diretórios

```
cinescope/
├── api/                        # funções serverless da Vercel (tmdb.js, health.js)
├── server/
│   ├── proxy.js                # lógica do proxy TMDB (compartilhada)
│   └── server.js               # servidor local: proxy + arquivos estáticos
├── vercel.json                 # configuração de deploy na Vercel
├── public/
│   ├── index.html
│   ├── css/styles.css          # responsivo, mobile-first
│   ├── assets/                 # favicon e imagens alternativas (SVG)
│   └── js/
│       ├── app.js              # roteador por hash, busca global, preferências
│       ├── config.js           # constantes (TTL de cache, limites)
│       ├── services/           # tmdb.js (API), cache.js (TTL), storage.js (LocalStorage)
│       ├── components/         # movieCard, states, pagination, toast, listDialog
│       ├── pages/              # home, explore, details, favorites, lists, history, compare, notFound
│       └── utils/              # dom, format, debounce, chartLoader
├── tests/server.test.mjs       # testes automatizados do proxy (node --test)
├── docs/ENDPOINTS.md           # endpoints do TMDB e do proxy
├── docs/TESTES.md              # roteiro de testes manuais
├── .env.example
└── package.json
```

## Configuração

1. Instale o **Node.js 18 ou superior**. Não há `npm install`, porque o projeto não tem dependências.
2. Crie uma conta em [themoviedb.org](https://www.themoviedb.org/signup). Depois, em **Settings → API**, solicite uma chave. O uso pessoal ou não comercial é gratuito, e o uso comercial exige um acordo com o TMDB.
3. Copie o arquivo de configuração:
   ```bash
   cp .env.example .env
   ```
   Preencha **`TMDB_READ_TOKEN`** (o "API Read Access Token", recomendado) **ou** `TMDB_API_KEY`.
4. (Opcional, recomendado pelas regras de atribuição) Baixe um logotipo oficial em
   <https://www.themoviedb.org/about/logos-attribution> e salve como `public/assets/tmdb-logo.svg`.
   Sem o arquivo, o rodapé mostra só a atribuição em texto.

## Executar

```bash
npm start          # http://localhost:3000
npm run dev        # reinicia ao salvar (node --watch)
npm test           # 15 testes automatizados (proxy local + função Vercel)
```

Para verificar a configuração, abra `http://localhost:3000/api/health`. A resposta deve ser `{"ok":true,"tmdbConfigured":true}`.

## Publicar na Vercel (recomendado)

O projeto já vem pronto para a Vercel:

- **`public/`** é servida como site estático pela CDN da Vercel.
- **`api/tmdb.js`** e **`api/health.js`** viram funções serverless. Elas usam a mesma lógica do proxy local (`server/proxy.js`).
- **`vercel.json`** reescreve `/api/tmdb/<caminho>` para a função e aplica os cabeçalhos de segurança (CSP etc.).

### Pelo site (com GitHub)

1. Envie o projeto para um repositório no GitHub. O `.env` já está no `.gitignore` e **não deve** ser enviado.
2. Em <https://vercel.com/new>, importe o repositório.
3. Na tela de configuração:
   - **Framework Preset:** `Other`.
   - **Build Command:** deixe vazio.
   - **Output Directory:** `public` (já vem definido no `vercel.json`).
4. Em **Environment Variables**, adicione `TMDB_READ_TOKEN` com o seu token. Marque Production, Preview e Development.
5. Clique em **Deploy**.
6. Abra `https://SEU-PROJETO.vercel.app/api/health`. A resposta deve ser `{"ok":true,"tmdbConfigured":true}`.

> Se você adicionar ou trocar a variável depois do deploy, faça um **Redeploy** (Deployments → ⋯ → Redeploy). As variáveis só valem para deploys novos.

### Pela linha de comando

```bash
npm i -g vercel
vercel login
vercel env add TMDB_READ_TOKEN     # cole o token quando pedir
vercel --prod
```

Para testar localmente no ambiente da Vercel, use `vercel dev`. Para o dia a dia, `npm start` continua funcionando.

### Observações sobre a Vercel

- **Cache:** as respostas da API saem com `s-maxage=300`, então a CDN da Vercel as guarda por 5 minutos. Isso reduz as chamadas ao TMDB e o uso de funções.
- **Limite de requisições:** o limite por IP vale por instância da função, porque a Vercel pode criar várias instâncias. Para um limite global rigoroso, use o Firewall da Vercel (Rate Limiting) ou um armazenamento como Upstash Redis.

## Publicar em outros serviços

Também funciona em qualquer serviço que rode Node.js, como Render, Railway, Fly.io ou uma VPS. O processo no **Render** é este:

1. Envie o projeto para um repositório Git. O `.env` já está no `.gitignore` e **não deve** ser versionado.
2. No Render, crie um **New → Web Service** e aponte para o repositório.
3. Configure o serviço:
   - **Build command:** vazio.
   - **Start command:** `npm start`.
4. Em **Environment**, adicione `TMDB_READ_TOKEN`. O Render define a `PORT` sozinho.
5. Faça o deploy e confira se `/api/health` responde.

Numa VPS, rode o app com `pm2 start server/server.js --name cinescope` ou como um serviço systemd, atrás de um Nginx com HTTPS.

> **Não publique só a pasta `public/` em hospedagem estática** (GitHub Pages, Netlify etc.). Sem o proxy, a aplicação não funciona, e colocar a chave no frontend a deixaria exposta.

## Cache

| Tipo | Validade no cliente |
|---|---|
| Listas (populares, tendências...) | 30 min |
| Busca e descoberta | 10 min |
| Detalhes do filme | 6 h |
| Gêneros | 24 h |

As entradas expiradas são removidas ao abrir o app. Quando a cota do LocalStorage enche, o app limpa o cache sozinho. O botão **"Limpar cache"** no rodapé força o recarregamento.

## Chaves do LocalStorage

`cs:favorites`, `cs:lists`, `cs:history` (máx. 50 itens), `cs:compare` (máx. 3), `cs:prefs` (idioma e últimos filtros) e `cs:cache:*`.

Favoritos, listas e histórico guardam apenas um recorte dos dados reais do TMDB (id, título, pôster, data e nota) para exibir os cartões sem novas requisições.

## Atribuição e termos do TMDB

- O rodapé exibe o aviso obrigatório: "Este produto usa a API do TMDB, mas não é endossado nem certificado pelo TMDB." Ele também traz um link para o TMDB e o espaço para o logotipo oficial.
- As imagens são carregadas diretamente de `image.tmdb.org`, sem cópia nem re-hospedagem.
- A página de detalhes tem um link para a página do filme no TMDB.
- Os trailers usam o player oficial do YouTube no modo `youtube-nocookie`.
- Consulte os termos atualizados em <https://www.themoviedb.org/api-terms-of-use>.

## Limitações conhecidas

- **Busca e filtros:** o endpoint de busca do TMDB só aceita filtro por ano. Por isso, gênero, nota e ordenação ficam desativados durante uma busca por texto, e a interface avisa isso.
- **Limite de páginas:** o TMDB não retorna páginas acima de 500.
- **Dados locais:** favoritos e listas ficam no navegador atual (escopo do MVP). Para sincronizar entre dispositivos, o próximo passo é ter contas de usuário e um banco de dados no backend.
- **Chart.js:** é carregado de CDN (jsDelivr). Sem acesso à CDN, a comparação mostra só a tabela e um aviso.

Veja também [docs/ENDPOINTS.md](docs/ENDPOINTS.md) e [docs/TESTES.md](docs/TESTES.md).
