# Estoque Certo — estado em 01/12/2026

Site publicado: https://estoque-certo-ifsc.vercel.app

## Compras e pedidos

- Na tela `/compras`, visualize a previsão semanal ou mensal e clique em **Agendar pedidos para daqui a 1 hora**. Um job `pg_cron` executado uma vez por minuto processa os agendamentos vencidos, mesmo com o navegador fechado. O cálculo é feito no banco na hora da execução, usando apenas produtos abaixo do mínimo, saldo, consumo dos últimos 30 dias e quantidades já abertas em outros pedidos.
- A semana cobre sete dias corridos; um pedido gerado na sexta cobre até a quinta. O mês cobre até a véspera da mesma data do mês seguinte, com ajuste em meses curtos.
- Em `/pedidos`, os itens aparecem agrupados por distribuidor, com quantidade, estado e previsão inicial de entrega em três dias úteis. Produtos sem cotação recente ficam aguardando cotação.
- Criar um pedido interno **não envia mensagens** a distribuidoras: para passar a `Envio confirmado`, a pessoa precisa efetivamente contatar o fornecedor e marcar o botão. A previsão é recalculada com base nessa confirmação. Somente **Conferi e recebi tudo** registra uma movimentação de entrada e acrescenta a quantidade ao saldo, em uma transação no banco. Existe cancelamento para agendamentos e pedidos ainda não enviados.
- A situação da reposição acompanha automaticamente o pedido: `Pendente` exige ação; `Em cotação` precisa de preço; `Compra planejada` tem pedido preparado ou em trânsito.

## Interface

O banco interpreta as datas de compra e chegada no fuso `America/Sao_Paulo`, inclusive quando uma sexta-feira à noite já é sábado em UTC.

- Paleta aplicada: Floresta Negra `#023618`, Escarlate `#DD1C1A`, Azul Aço `#0582CA`, Grão de café `#100007` e Alice Azul `#D8E1E9`. A lateral é um verde mais claro, a marca tem branco e verde, ações de cadastro são verdes, ações normais azuis e ações destrutivas vermelhas.
- O almoxarifado 3D distribui prateleiras A1–A18 em três fileiras e situa as geladeiras 1–3 em posições separadas. Produto, saldo e localização vêm do mesmo cadastro usado nas telas de materiais. A análise em `/analise` mostra saídas dos últimos 7 ou 30 dias.
- As planilhas foram retiradas das telas de materiais e compras. Os logs ficam apenas na rota autenticada `/tecnico/logs`, sem entrada no menu; continuam locais ao navegador e precisam de aperfeiçoamento posterior.
- O banco contém **26 produtos e 8 distribuidoras de apresentação**, todos ilustrativos. As localizações também representam um almoxarifado simulado. Não apresente os pedidos internos como compras transmitidas automaticamente aos distribuidores.

## Validação

- `npx tsc -b` e `npx vite build --configLoader runner` concluídos. Os 4 testes de compras, 6 testes de domínio e 7 testes de migração passaram; a suíte de migração exigiu `--hookTimeout=45000` neste ambiente.
- Fluxo de agendar → processar → confirmar envio → registrar entrada executado em transação SQL com `ROLLBACK`; pedidos e entradas de teste não ficaram gravados. A tarefa cron executou sem erros e o deploy de produção retornou `READY`; páginas e módulos JS responderam HTTP 200.
- Ainda é necessária verificação visual manual autenticada no telefone. O prazo de entrega é apenas estimado; o sistema não integra uma API de fornecedor.
