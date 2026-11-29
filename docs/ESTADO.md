# Estado da implementação — 29/11/2026

## Publicado

- Site React/TypeScript na Vercel com login/cadastro Supabase, painel, materiais, fornecedores, movimentações, alertas de reposição e comparação de cotações.
- Importação CSV na tela Materiais, com modelo de arquivo, lotes de até 100 registros e retorno de erros por código.
- API Python/FastAPI em projeto Vercel separado, com `/health`, `/docs`, `/openapi.json` e rotas autenticadas de materiais, importação, reposição, fornecedores, cotações e movimentações.
- Supabase ativo com migração SQL, RLS por conta e função de movimentação transacional. Conta confirmada recebeu 18 materiais, 3 fornecedores, 8 cotações e 18 entradas iniciais, todos fictícios e identificados como demonstração.

## Verificado

- `npm run build` passou após adicionar o importador CSV; `python -m py_compile api_backend/app.py` passou.
- Deploys do site e API em estado READY; site, `/health` e `/openapi.json` responderam HTTP 200. `/materiais` sem autenticação respondeu 401, conforme esperado.
- Supabase Auth: Site URL `https://estoque-certo-ifsc.vercel.app` e redirect URL `https://estoque-certo-ifsc.vercel.app/**` salvos e conferidos no painel.
- A migração tinha 13 testes automatizados aprovados na etapa inicial, incluindo regra de saldo, isolamento e permissão em PostgreSQL local PGlite.

## Ainda não comprovado de ponta a ponta

- Login, importação CSV e fluxos com JWT real através do site e API publicados; navegação no celular; corrida entre duas sessões reais.
- FlutterFlow: telas para apresentação ainda serão geradas pelo usuário; elas não são a aplicação publicada nem estão conectadas automaticamente à API.

As cotações são manuais e fictícias. Não há busca automática de preços reais, conversão entre unidades, várias contas em uma organização ou versão Android publicada.
