# Etapa 5 — Financeiro pessoal, cartões e contas

## Meta
Entregar controle financeiro manual, independente, com receitas, despesas, cartões opcionais, faturas previstas, contas futuras/recorrentes e compartilhamento autorizado. Sem conexão a bancos e sem pagamentos reais.

## Telas e fluxos
1. **Resumo:** período selecionável, entradas, saídas, saldo calculado, vencimentos e previsão de compromissos; gráficos somente quando agregarem valor, valores formatados PT-BR.
2. **Receitas:** origem, valor positivo, data de competência/recebimento, categoria opcional, notas; status prevista/recebida; criação e edição sem obrigatoriedade de anexos.
3. **Despesas:** destino, valor, data, forma de pagamento (dinheiro, débito, PIX, crédito, transferência, outro); cartão opcional se crédito; categoria/notas opcionais. Se o usuário selecionar crédito sem cartão cadastrado, registro continua possível e exibe aviso de que a fatura não será acompanhada.
4. **Cartões:** apelido, emissor opcional, limite opcional, dia de fechamento, dia do vencimento, status ativo/inativo, moeda BRL; campos sensíveis como número integral, CVV, credenciais bancárias não são aceitos. Listar faturas previstas por ciclo.
5. **Parcelas:** quando despesa de crédito vinculada a cartão, informar número de parcelas, primeira competência/ciclo conforme regra de fechamento, gerar parcelas previstas vinculadas à compra; editar/cancelar/estornar com política de consistência.
6. **Contas a pagar:** compromisso futuro único ou recorrente (mensal etc), valor fixo ou variável estimado, descrição, vencimento, status previsto/pago/cancelado, regra de lembrete, origem da recorrência; evitar criar infinitas instâncias: gerar ocorrências em horizonte finito.
7. **Histórico e filtros:** período, tipo, status, forma de pagamento, cartão, categorias; pesquisa, detalhe e edição.

## Regras financeiras fundamentais
- Armazenar valores em centavos inteiros ou `numeric` exato, nunca float JS para somatórios. Precisão e arredondamento documentados.
- Distinguir **lançamento de compra a crédito**, **parcelas previstas** e **pagamento de fatura** para não contabilizar duas vezes a mesma despesa no resumo. Escolher explicitamente regime de caixa/competência exibido e documentar regras; não misturar resultados.
- Parcelas precisam somar exatamente o valor da compra (distribuição dos centavos residuais); cálculo da primeira fatura considera datas de fechamento/vencimento e configuração do cartão, não simplesmente mês seguinte.
- Recorrência não pode duplicar contas ao reexecutar rotina, deve suportar edição apenas desta ocorrência ou da série futura; mudanças de vencimento respeitam meses com menos dias.
- Cada conta/cartão/receita/despesa pertence a usuário ou perfil gerenciado autorizado; visibilidade privada por padrão, compartilhamento explícito.
- Ao compartilhar despesa com grupo, NÃO assumir automaticamente que deve afetar saldo financeiro do grupo; destino de integração e visibilidade são escolhas independentes.

## Schema conceitual
- `finance_accounts` opcional se houver carteiras/categorias simples (não obrigar cadastrar conta para registrar transações).
- `finance_categories(id, owner_user_id, name, type)` com categorias padrão opcionais.
- `finance_entries(id, owner_user_id, subject_managed_profile_id, created_by_user_id, group_id, visibility, kind income/expense, description, amount_cents, occurred_on, status, payment_method, card_id nullable, source_type nullable, source_id nullable, created_at, updated_at)`.
- `credit_cards(id, owner_user_id, name, issuer nullable, limit_cents nullable, closing_day, due_day, is_active)`.
- `credit_purchases(id, finance_entry_id unique, card_id, installment_count, purchase_date)` e `credit_installments(id, purchase_id, installment_number, amount_cents, invoice_period, due_date, status, unique(purchase_id,installment_number))`.
- `bills(id, owner_user_id, description, amount_cents nullable, recurrence_rule nullable, next_due_on, status, ... )`; `bill_occurrences(id, bill_id, due_on, amount_cents, paid_at, status, unique(bill_id,due_on))`.
- `finance_entry_shares`/ACL e referências de integração com compras; FKs e policies consistentes.

## Notificações
- Lembrete de conta a vencer e fatura próxima: **apenas in-app**, cada usuário com preferências próprias, sem e-mail/push. Notificar somente o usuário autorizado e evitar exibir valores privados a outros membros.

## Segurança e testes
- RLS em todos os recursos e filhos (cartões, parcelas, faturas, ocorrências); não permitir alterar `card_id` para cartão de outro usuário.
- Compra de R$ 100,01 em 3 parcelas gera valores cuja soma é exata.
- Compra com cartão não cadastrado grava despesa normalmente sem gerar fatura.
- Compromisso mensal não duplica em execução repetida; faturamento não duplica no extrato.
- A não lê/edita dados financeiros privados de B mesmo pertencendo ao mesmo grupo; ao revogar acesso, B deixa de consultar.
- Sem dados bancários completos, sem importação OFX, boleto pago, Pix automático ou integração bancária no Beta.
