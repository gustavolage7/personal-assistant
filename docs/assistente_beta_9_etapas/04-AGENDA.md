# Etapa 4 — Agenda, requisitos e notificações internas

## Meta
Criar o módulo Agenda, utilizável isoladamente, com compromissos simples e completos, requisitos de preparação, motivo opcional, lembretes individuais e central de notificações persistentes **dentro do aplicativo**.

## Experiência do usuário
**Tela principal:** visualização em lista cronológica e calendário (mês/semana ou modo alternável conforme complexidade), filtro por período, status, pesquisa por título, botão adicionar; estados vazios e paginação quando necessário.

**Cadastro simples:** título obrigatório; data e horário (ou dia inteiro), descrição/local opcionais; status padrão planejado; lembretes opcionais. Usuário não é obrigado a vincular compras ou finanças.

**Cadastro completo:** form organizado em três seções: (1) atividade: título, data/hora, descrição/local; (2) requisitos: lista de itens/ações, status pendente/concluído, quantidade/unidade opcionais, obrigatoriedade; (3) motivo da atividade: campo livre opcional. Permitir mudar de simples para completo sem apagar dados.

**Estados:** planejado, preparação pendente, pronto, concluído, cancelado. Requisitos obrigatórios concluídos = pronto, porém estado final concluído só por ação explícita. Atividade sem requisitos não fica automaticamente bloqueada. Data passada não significa automaticamente concluído.

**Lembretes:** habilitar/desabilitar por atividade; antecedência configurável (ex.: 7 dias, 4 dias, 1 dia, 1 hora, no horário). Cada usuário escolhe o lembrete referente ao registro que consegue acessar; não mudar preferência de familiares. Mensagem contextual pode citar somente requisitos que destinatário está autorizado a ver. Ex.: “Para Manutenção da Pia, faltam Veda-Rosca e Joelho. Atividade em 4 dias.”

## Integrações opcionais
- Em requisitos, usuário pode **optar** por criar/adicionar um item à sua lista de compras; se não optar, Agenda continua independente.
- Consultas médicas criadas no módulo Saúde **não** são automaticamente agendamentos da Agenda; oferecer escolha para criar vínculo e evitar duplicações (Etapa 7).
- Cada evento pode ser privado (padrão), compartilhado com grupo ou pessoas autorizadas; Etapa 4 já aplica ACL-base, e tela avançada de compartilhamento/gerenciamento será refinada na Etapa 8.

## Schema sugerido
- `agenda_events(id, owner_user_id, subject_managed_profile_id nullable, created_by_user_id, group_id nullable, visibility, title, description, location, starts_at UTC, ends_at nullable, all_day, timezone, reason nullable, status, kind simple/complete, timestamps)`.
- `agenda_requirements(id, event_id, text, quantity nullable, unit nullable, required bool, fulfilled_at nullable, sort_order)`.
- `agenda_reminder_preferences(id, event_id, recipient_user_id, offset_minutes, enabled, unique(event_id,recipient_user_id,offset_minutes))`.
- `notifications(...)` da fundação; ledger/chave de deduplicação por evento, destinatário, ocorrência, antecedência e tipo.
- `agenda_event_shares`/ACL se necessário, evitando concessões polimórficas inseguras. Não permitir que requisito seja lido fora da permissão do evento.

## Motor de notificações internas
- Usar agendamento server-side compatível com plano Supabase (p. ex. Cron + função SQL/Edge Function autorizada). Verificar disponibilidade no projeto antes de decidir.
- Rotina calcula `due_at`, determina destinatários habilitados e ativos, verifica permissão atual, insere notificação uma vez e registra processamento. Não rodar agendamento somente no navegador.
- Quando grupo/permissão é revogada, não criar avisos novos para ex-membros; acesso ao link do aviso deve revalidar permissão. Evitar conteúdo sensível no corpo da notificação, especialmente quando compartilhamento é revogado.
- Centro: sino com contador, lista (não lidas/todas), marcar lida, abrir origem, data de geração, lidar com origem excluída ou acesso revogado. O aplicativo fechado **não** exibe push/alerta; o registro aparece ao entrar. Sem e-mail.
- Definir eventual recalculação/cancelamento de lembretes quando evento é adiado, cancelado, excluído ou requisito muda; idempotência e timezone/DST.

## UX e critérios de aceite
1. Usuário cria simples/completo, edita, conclui, cancela e lista apenas seus eventos ou explicitamente compartilhados.
2. Completo tem 3 seções e motivo opcional; requisitos podem ser marcados individualmente; estado calculado sem falsificar conclusão.
3. Evento privado de A não aparece para B, nem com ID conhecido; compartilhado respeita leitura/edição separadas.
4. Dois familiares podem criar lembretes diferentes para mesmo evento sem afetar um ao outro.
5. Rotina gera 1 notificação por configuração vencida, mesmo executada duas vezes; cancelar/remarcar não duplica.
6. Notificações persistem entre logins, são visíveis só ao destinatário, podem ser marcadas lidas e abrem origem quando permitido.
7. Nenhuma API SMTP/push é chamada.

## Fora do escopo
- Sincronização com Google Calendar, e-mail, SMS, push, IA, calendário público, automações financeiras compulsórias.
