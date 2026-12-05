# Testes

## 1. Testes automatizados (proxy)

```bash
npm test
```

Os 15 testes, em `tests/server.test.mjs` e `tests/vercel.test.mjs`, cobrem:

- health check;
- injeção da credencial só no upstream;
- descarte de parâmetros não permitidos, incluindo um `api_key` vindo do cliente;
- `include_adult=false` forçado;
- cache do servidor (`X-Cache`);
- bloqueio de endpoints fora da lista;
- 401 do TMDB convertido em 502, sem vazar dados;
- repasse do 404;
- TMDB fora do ar (502);
- servidor sem credencial (503);
- token v4 enviado como Bearer;
- limite de requisições (429);
- arquivos estáticos, CSP e proteção contra path traversal;
- função da Vercel: URL reescrita (`?path=`), URL original e bloqueio de endpoints.

> Os testes usam um "TMDB falso" local **apenas** para exercitar o proxy. A aplicação nunca usa dados simulados.

## 2. Roteiro de testes manuais

Pré-requisito: rode `npm start` com uma credencial válida e abra `http://localhost:3000`. Use o DevTools (F12) nas abas **Network** e **Application → Local Storage**.

| # | Cenário | Passos | Resultado esperado |
|---|---|---|---|
| 1 | Página inicial | Abrir `/` | O destaque e as cinco seções aparecem. Durante o carregamento surgem skeletons. |
| 2 | Recomendações sem histórico | Limpar o LocalStorage e recarregar | A seção de recomendações mostra a mensagem "Ainda não temos recomendações personalizadas". |
| 3 | Recomendações personalizadas | Favoritar um filme e voltar ao início | Aparece a seção "Porque você favoritou ...", com filmes do TMDB. |
| 4 | Debounce da busca | Digitar "matrix" rapidamente no cabeçalho | A aba Network mostra **uma** chamada `/search/movie` (ou poucas, sempre com as anteriores canceladas). A URL vira `#/explore?q=matrix`. |
| 5 | Busca com menos de 2 caracteres | Digitar "a" e pressionar Enter | Aparece o aviso "Digite pelo menos 2 caracteres". Nenhuma requisição é feita. |
| 6 | Busca sem resultados | Buscar "xqzwvk" | Aparece o estado vazio "Nenhum filme encontrado". |
| 7 | Filtros | Em Explorar: Gênero = Ação, Ano = 2023, Avaliação 7+, ordenação "Maior nota" | A URL contém os filtros e os resultados respeitam todos eles. |
| 8 | Filtros persistentes | Aplicar filtros, ir ao Início e voltar a "Explorar" pelo menu | Os últimos filtros são reaplicados (`cs:prefs.lastFilters`). |
| 9 | Restrição da busca | Buscar um termo | Gênero, nota e ordenação ficam desativados, com nota explicativa. O filtro de ano funciona. |
| 10 | Paginação | Clicar em "Próxima" e depois usar o botão voltar do navegador | A página muda, a URL ganha `page=2` e o voltar retorna à página 1. |
| 11 | Detalhes | Abrir um filme popular | Pôster, backdrop, sinopse, gêneros, duração, nota, votos, direção, elenco com fotos, trailer e recomendações aparecem. |
| 12 | Sem trailer | Abrir um filme antigo ou pouco conhecido | Aparece "Nenhum trailer disponível no TMDB", sem player vazio. |
| 13 | Imagem alternativa | Abrir um filme sem pôster ou um ator sem foto | Aparece o SVG "Sem pôster" ou a silhueta. |
| 14 | Favoritos | Clicar em ♥ num cartão, recarregar e abrir Favoritos | O filme persiste e o contador do menu é atualizado. Clicar em ♥ de novo remove o filme. |
| 15 | Listas | Clicar em ＋, criar "Fim de semana", marcar e desmarcar listas | As listas são salvas. Em `#/lists` é possível renomear, excluir e remover filmes. Nomes duplicados ou vazios mostram erro. |
| 16 | Histórico | Fazer buscas e abrir filmes, depois ir a Histórico | As buscas aparecem com o total de resultados e os filmes vistos com data. É possível remover itens e limpar tudo. |
| 17 | Comparação | Clicar em ⇄ em 2 ou 3 filmes e abrir Comparar | Aparecem a tabela (com o melhor valor destacado) e três gráficos (nota, duração, orçamento × bilheteria). |
| 18 | Limite da comparação | Tentar adicionar um 4º filme | Aparece o aviso "no máximo 3 filmes". |
| 19 | Busca na comparação | Digitar no campo "Adicionar filme" | Aparecem sugestões com debounce. Os filmes já incluídos ficam desativados. |
| 20 | Cache | Abrir o Início, recarregar e observar a aba Network | Na segunda carga não há chamadas `/api/tmdb` para as listas, porque o cache ainda é válido. As chaves `cs:cache:*` têm o campo `exp`. |
| 21 | Limpar cache | Clicar em "Limpar cache" no rodapé | Os dados são buscados de novo. |
| 22 | Idioma | Trocar para English (US) | Títulos, sinopses e gêneros vêm em inglês. |
| 23 | Falha de rede | Ativar o modo Offline no DevTools, limpar o cache e navegar | Aparece um erro claro com "Tentar novamente". **Nenhum dado fictício é exibido.** |
| 24 | Servidor sem chave | Rodar sem `.env` | O erro "Servidor sem credencial do TMDB..." aparece na interface. |
| 25 | Filme inexistente | Abrir `#/movie/999999999` | Aparece "Conteúdo não encontrado no TMDB". |
| 26 | Rota inexistente | Abrir `#/abc` | Aparece a página "Página não encontrada". |
| 27 | Responsividade | Testar a 390 px, 768 px e 1366 px | Não há rolagem horizontal da página. Em telas pequenas o menu vira hambúrguer. |
| 28 | Segurança | Abrir `/api/tmdb/account` e ver o código-fonte do frontend | O endpoint responde 404 e a chave não aparece em nenhum arquivo nem requisição do navegador. |
| 29 | Acessibilidade básica | Navegar só com o teclado (Tab) | O link "Pular para o conteúdo" e o foco ficam visíveis. Os botões têm `aria-label`. |
