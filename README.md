# Estoque Certo

Projeto Integrador do IFSC: controle de materiais, movimentações, reposição automática por estoque mínimo e comparação de cotações de fornecedores por unidade equivalente.

- Site: https://estoque-certo-ifsc.vercel.app
- API FastAPI: https://estoque-certo-api.vercel.app/docs
- Contrato OpenAPI: https://estoque-certo-api.vercel.app/openapi.json
- Situação e limites de validação: [docs/ESTADO.md](docs/ESTADO.md)

## Funcionalidades

Login/cadastro com Supabase Auth; painel; cadastro e edição de materiais e fornecedores; entrada e saída com histórico e proteção contra saldo negativo; alertas de reposição e sugestão para completar o mínimo; cotações manuais e comparação por unidade base. A página Materiais também importa CSV de até 1.000 linhas, em lotes de 100, e fornece um modelo para baixar. A importação informa erros por código e não altera produtos existentes.

O banco publicado contém **18 materiais, 3 fornecedores e 8 cotações fictícios**, identificados como demonstração. Preços não vêm de fornecedores reais. Cada conta enxerga somente os próprios dados. A função SQL `registrar_movimentacao` mantém saldo e histórico na mesma transação; políticas RLS restringem acesso por conta.

## Executar localmente

Requer Node.js 20 ou superior e um projeto Supabase. Para um banco novo, revise e aplique `supabase/migrations/202611190001_inicial.sql` no SQL Editor. Copie `.env.example` para `.env` e informe a URL e a chave **pública** do projeto. Nunca ponha `service_role` no navegador.

```bash
npm ci
npm run dev
npm run test
npm run build
```

Para publicar a API Python, veja [api_backend/README.md](api_backend/README.md). As rotas de dados exigem `Authorization: Bearer <access_token>` do usuário autenticado no Supabase. A API não usa chave de administrador e repassa o JWT ao Supabase para aplicar RLS.

## Login e redirecionamento

No Supabase, em **Authentication → URL Configuration**, defina **Site URL** como `https://estoque-certo-ifsc.vercel.app` e adicione `https://estoque-certo-ifsc.vercel.app/**` às URLs de redirecionamento. Isso evita que e-mails de confirmação apontem para `localhost:3000`. A configuração do painel ainda precisa ser conferida no projeto publicado.

## Regras e limites

- Alerta quando saldo < mínimo; mínimo zero desativa alerta. Urgente quando saldo ≤ 25% do mínimo. A sugestão completa o estoque mínimo.
- Compare embalagens após informar a quantidade na mesma unidade base (por exemplo, 100 m de cabo), sem conversão automática entre unidades físicas diferentes.
- Preços, frete, disponibilidade e prazo não são atualizados automaticamente. A API calcula preço unitário e, se informada uma quantidade desejada, pacotes inteiros e desembolso.
- O importador CSV é parcial por linha: se ocorrer erro após o cadastro, confira o saldo antes de repetir aquele código.
- Contas são isoladas. Organizações com vários usuários, testes simultâneos de concorrência em serviço real e integração efetiva das telas no FlutterFlow ficam fora da validação atual.

O protótipo das telas em FlutterFlow é separado do site real. Não apresente telas geradas como aplicativo integrado se usar dados locais de demonstração.
