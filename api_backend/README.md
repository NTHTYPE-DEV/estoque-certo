# API do Estoque Certo

FastAPI para o projeto integrador. Requer `SUPABASE_URL` e `SUPABASE_ANON_KEY` (chave pública); todas as rotas com dados exigem `Authorization: Bearer <access_token>` do Supabase Auth. O banco aplica RLS. Não use chave `service_role`.

- `GET /health`: disponibilidade, sem autenticação.
- `GET /materiais`, `POST /materiais`, `POST /materiais/importacao`: consulta e cadastro em lote (até 100 por chamada).
- `GET /reposicao`: calcula automaticamente faltas, sugestão e prioridade a partir do saldo atual.
- `GET /fornecedores`, `POST /fornecedores`: fornecedores.
- `GET /cotacoes/{material_id}?quantidade=120`, `POST /cotacoes`: custo unitário e desembolso por embalagens inteiras.
- `GET /movimentacoes`, `POST /movimentacoes`: histórico e movimentação atômica via função SQL que proíbe saldo negativo.
- `GET /openapi.json` e `/docs`: importe o primeiro no FlutterFlow.

Os saldos da importação são registrados por uma entrada inicial; uma falha parcial aparece em `erros` e exige revisão antes de repetir. Cada usuário enxerga seus próprios materiais. As cotações de demonstração são fictícias.
