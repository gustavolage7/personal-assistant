# Etapa 6 — Compras, produtos, estabelecimentos e histórico de preços

## Meta
Oferecer listas práticas, produtos reaproveitáveis, estabelecimentos opcionais e registro de compras com comparação histórica de preços, com integração financeira **estritamente opcional**.

## Telas e UX
1. **Listas de compras:** criar nome/data/descrição opcionais, adicionar itens e quantidades, definir proprietário, visibilidade privada por padrão; estabelecimento inicialmente vazio.
2. **Itens:** digitação com busca por produtos do próprio catálogo ou catálogo disponibilizado com permissão; se inexistente, oferecer 'Criar produto' sem sair do fluxo; unidade, quantidade, observação, marcado comprado/pendente, preço estimado opcional.
3. **Estabelecimentos:** cadastro de nome, cidade/bairro opcionais, tipo e anotações; nenhuma necessidade de coordenada ou endereço completo. Selecionar estabelecimento ao realizar compra, podendo permanecer vazio.
4. **Concluir compra:** revisar itens comprados, preços reais e quantidades/unidades; confirmar subtotal/total, registrar histórico; não assumir todos os itens comprados se alguns ficaram pendentes.
5. **Histórico/comparação:** registros por produto/unidade e estabelecimento, data, quantidade, preço unitário normalizado quando confiável; apresentar comparações apenas de unidade comparável (ex.: R$/kg versus R$/kg), sem declarar automaticamente “mais barato” para embalagens incompatíveis.

## Integração opcional Financeiro
- Na conclusão, checkbox independente: **Registrar despesa no Financeiro?** Desmarcado por padrão ou lembrar preferência apenas com consentimento explícito. Se ligado, escolher destino pessoal ou familiar autorizado, valor e forma de pagamento; sem exigir cartão cadastrado.
- Compartilhar lista/compra não implica lançar despesa; lançar despesa não implica compartilhar. Ex.: presente particular pode permanecer privado e não ir para despesas familiares.
- Operação idempotente: apenas uma despesa por compra concluída e destino escolhido, com vínculo rastreável. Edição/cancelamento posterior oferece opção clara de atualizar/estornar lançamento; não apagar histórico silenciosamente.
- Requisito da Agenda pode ser adicionado como item de lista **sob ação explícita**, sem dependência obrigatória.

## Dados sugeridos
- `shopping_products(id, owner_user_id nullable, name, category nullable, unit, brand nullable, created_at)`; política de reutilização que não exponha dados pessoais; catálogo coletivo apenas se aprovado.
- `shopping_stores(id, owner_user_id, name, city nullable, category nullable)`.
- `shopping_lists(id, owner_user_id, subject_managed_profile_id nullable, group_id nullable, visibility, title, status, store_id nullable, created_at, updated_at)`.
- `shopping_list_items(id, list_id, product_id nullable, label, planned_qty numeric, planned_unit, actual_qty nullable, actual_unit nullable, estimated_price_cents nullable, actual_price_cents nullable, checked_at nullable, sort_order)`.
- `shopping_purchases(id, list_id, completed_by_user_id, store_id nullable, purchased_at, total_cents, status)`; `shopping_purchase_items(id, purchase_id, product_id nullable, name_snapshot, unit_snapshot, quantity, unit_price_cents, total_cents)`.
- `shopping_finance_links(id, purchase_id, finance_entry_id, unique(purchase_id,finance_entry_id))` ou vínculo exclusivo por compra/destino; garantir FK e unicidade.
- `shopping_shares`/ACL para listas e compras. Filhos só podem ser acessados através do pai autorizado.

## Segurança/aceite
- Lista privada de A não aparece para B mesmo no mesmo grupo; listas autorizadas compartilhadas podem ser editadas somente com permissão de edição.
- É possível criar lista sem estabelecimento, adicionar item novo, marcar parcialmente, finalizar compras reais do exemplo sem anexos.
- Ao concluir, histórico de preço permite comparação por data/estabelecimento e unidade normalizada.
- Ao optar por financeiro, é criada despesa única; ao não optar, nenhuma despesa; não criar duplicatas por duplo clique/retry.
- Alterar lista não dá direito a consultar dados financeiros de quem não concedeu permissão.
- Não implementar leitura automática de cupom fiscal, integração com supermercados, geolocalização, OCR ou estoque externo nesta etapa.
