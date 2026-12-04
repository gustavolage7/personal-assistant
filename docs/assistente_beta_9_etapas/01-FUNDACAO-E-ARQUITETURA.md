# Etapa 1 — Fundação e arquitetura do Beta

## Meta
Criar repositório e projeto web React + TypeScript + Vite, integração segura com Supabase, banco inicial versionado, layout responsivo, padrões de código e pipeline de testes. Entregar um esqueleto **executável e publicável**, não módulos de negócio completos.

## Entregáveis funcionais
1. App React TypeScript/Vite com roteamento público/privado, shell de aplicação (topbar, menu lateral adaptável, placeholder de dashboard, acesso ao aviso Beta), tema visual simples, acessível e consistente; tela de login poderá ser placeholder até etapa 3.
2. Integração `SupabaseClient` com URL e publishable/anon key em `.env.example`, sem credenciais reais; conexão checada com tratamento de falha.
3. Setup local, comandos para instalação, execução, lint, typecheck, testes, build e publicação em hosting estático; rota SPA com fallback correto no host escolhido.
4. Arquitetura por feature, schemas de formulário (ex.: Zod), cliente de dados isolado em adaptadores/repositórios, estratégia de queries/cache, tratamento central de erros, toasts e estados loading/empty.
5. Banco com migrations SQL versionadas; seeds somente com entidades fictícias para desenvolvimento; política de atualização/reversão e documentação de permissões.
6. Testes automatizados mínimos e pipeline GitHub Actions para lint, typecheck, testes e build (sem segredos no workflow público).

## Schema-base preparado agora (sem implementar telas posteriores)
- Supabase Auth `auth.users` como fonte de identidade.
- `profiles(id uuid FK auth.users, display_name, timezone, status, must_change_password bool, beta_notice_version_accepted nullable, created_at, updated_at)`; NÃO criar tabela própria de senhas.
- `platform_admins(user_id uuid PK, granted_at)` com proteção e provisionamento apenas por migração/script seguro.
- `groups(id uuid, name, owner_user_id uuid, status, timestamps)`.
- `group_memberships(id, group_id, user_id, role, status, joined_at, left_at, unique(group_id,user_id,...) conforme semântica de histórico)`.
- `group_invitations(id, group_id, invitee_user_id, invited_by, status, expires_at)`; requer aceite, sem listagem pública de usuários/e-mails.
- `managed_profiles(id, group_id, display_name, status, created_by_user_id, timestamps)` e `managed_profile_guardians(managed_profile_id, user_id, permissions, status)`.
- Estrutura segura para permissões granulares: propor ACLs por tipo de recurso ou tabelas de share específicas; antes de usar ACL polimórfica assegurar validação de integridade e RLS. Uma opção simples é implementá-la nos módulos com `owner_user_id`, `visibility`, `group_id`, `created_by_user_id` e `record_shares` tipada/por módulo.
- `beta_notice_versions(version, text, published_at)` e `beta_notice_acceptances(user_id, version, accepted_at)`.
- `notifications(id, recipient_user_id, category, title, message, related_entity_type, related_entity_id, due_at, created_at, read_at, dedupe_key unique per recipient)`.
- `feedback_reports(id, user_id, category, module, description, status, created_at, updated_at)`.
- `admin_audit_log` para ações privilegiadas, sem senhas ou tokens.

## Segurança e autorização
- Ativar **RLS e deny-by-default** em todas as tabelas do schema exposto; criar policies pequenas e testáveis para ler/escrever apenas o próprio perfil e dados permitidos. Todas as alterações de funções `SECURITY DEFINER` passam por revisão de `search_path`, grants e bypass de RLS.
- As alterações privilegiadas de Auth, membership e recuperação são executadas em Edge Functions/rotinas server-side com JWT verificado e role superadmin verificado no banco; cuidado com autenticação da Edge Function no runtime atual (testar, não pressupor validação automática).
- Definir contrato comum para `canRead`, `canEdit`, `canShare`, `canManage` e checar `auth.uid()` + membership ativa + grants; não confiar em dados fornecidos pelo cliente.
- Não permitir usuário qualquer alterar `platform_admins`, `must_change_password`, flags de aceite ou status de outro usuário.
- Estruturar índice para consulta por `owner_user_id`, `group_id`, data/vencimento e `recipient_user_id` onde aplicável.

## Estrutura da interface
- Barra de navegação: Dashboard, Agenda, Financeiro, Compras, Saúde, Notificações, Feedback, Configurações. Administração só com autorização (implementada etapa 9). Menus de módulos ainda não implementados aparecem como 'em preparação', não como tela falsa funcional.
- Layout e responsividade: sidebar no desktop e navegação adequada ao mobile; formulários componentes reutilizáveis, sem dependência rígida de Supabase.
- Design tokens: espaçamento, tipografia, estados sucesso/erro/aviso, contraste.

## Backup e operação
- Definir rotina documentada de exportação protegida e restauração em ambiente de testes; incluir como executar sem comprometer chaves. Backups fora do repositório; testar restore com dados fictícios; registrar data do último backup.
- Instruções sobre pausas/inatividade e limites do plano gratuito do Supabase: verificar condições vigentes no dashboard antes do uso prolongado. Não depender cegamente de quotas fixas.
- Criar `DECISIONS.md` para registrar decisões técnicas posteriores e tradeoffs.

## Testes e critérios de aceite
- `npm run dev`, `lint`, `typecheck`, `test`, `build` funcionam.
- SPA acessível por URL direta, navegação e reload; página 404 apropriada.
- Em frontend, somente variáveis públicas esperadas. Falhas de rede exibem erro amigável.
- Migrations aplicam em base limpa; tentativa de tabela protegida por visitante/não membro é negada. Testes com usuário A/B/C cobrem isolamento mínimo.
- Entregar `.env.example`, README para setup e relatório de decisões técnicas.

## Fora do escopo
- Implementar todos os formulários de negócio; contas de testadores; integração Laravel, app nativo, IA, SMTP, push, cobrança, uploads.
