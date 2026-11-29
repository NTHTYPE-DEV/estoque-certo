# API do Estoque Certo

FastAPI publicada em https://estoque-certo-api.vercel.app. O arquivo
`/openapi.json` pode ser importado no FlutterFlow. Cada chamada aos dados
exige `Authorization: Bearer <access_token>` do Supabase Auth. A API usa
somente a chave pública e preserva as políticas RLS do banco.

Em produção, configure `SUPABASE_URL` e `SUPABASE_ANON_KEY` na hospedagem.

Rotas: `/materiais`, `/materiais/importacao` (até 100 por requisição),
`/reposicao` (alerta automático e quantidade sugerida),
`/fornecedores`, `/cotacoes/{material_id}?quantidade=120`,
`/movimentacoes` (entrada/saída pela função transacional do banco),
`/health`, `/docs`.

Os preços de demonstração são fictícios. A API não consulta preços reais
de fornecedores e não usa chave de administrador no cliente.
