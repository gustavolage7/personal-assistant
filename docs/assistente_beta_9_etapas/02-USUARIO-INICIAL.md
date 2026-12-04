# Etapa 2 — Bootstrap do usuário administrador inicial

## Meta
Criar **uma única identidade inicial** de superadministrador da plataforma (proprietário do projeto) com login Supabase e direito de provisionar convidados futuramente, sem fluxo de cadastro público e sem expor chaves administrativas no browser.

## Observação sobre ordem
Como o painel da gestão só chega na etapa 9, a etapa 2 entrega **um procedimento administrativo restrito**, executado pelo operador em ambiente seguro, para criar/ativar a conta inicial e posteriormente contas de teste. A interface de usuários não é desenvolvida aqui.

## Fluxo de bootstrap
1. Operador configura projeto Supabase, migrations e variáveis em máquina local/segredo do servidor.
2. Executa script CLI protegido **fora do frontend** ou operação operacional documentada no painel administrativo Supabase; cria usuário com e-mail de autenticação, senha temporária forte e `email_confirm` quando necessário para não depender de envio de e-mail (conforme API/versão atual).
3. Cria/associa perfil inicial e marca `must_change_password=true`; associa usuário à lista `platform_admins` numa transação/rotina segura.
4. O procedimento retorna só ID e status; senha temporária comunicada diretamente ao operador, nunca armazenada em log, repositório, tabela ou arquivo de exportação.
5. Após login (Etapa 3), o operador aceita aviso e muda senha temporária; o status admin deve permanecer.

## Regras de negócio
- `platform_admins` é separado de `group_memberships.role=owner`; titular da plataforma não ganha leitura indiscriminada dos dados privados de testadores só por ser admin.
- A operação é idempotente (não cria duplicação se reexecutada). Diante de conta existente, não sobrescrever senha ou privilégio automaticamente sem intervenção explícita.
- `signUp` público desabilitado tanto na interface quanto na configuração do Supabase; testar chamada manual anônima de cadastro. Se a configuração do serviço não bloquear um vetor de criação, implementar proteção adequada antes de convidar usuários.
- Contas de grupo serão inicialmente criadas via operador/admin da plataforma, jamais pelo chefe de grupo via chamada ao Admin Auth no cliente.
- Exigir MFA para operador quando viável; não deixar a credencial admin em navegador público.

## Provisionamento operacional de usuários futuros
- Documentar script/Edge Function autorizada para: criar conta a partir de email/nome, gerar senha temporária forte, criar `profiles`, marcar troca obrigatória; entregar senha por canal privado. Validar limites e erro de duplicidade.
- Não enviar e-mails de boas-vindas/convite/recuperação. Não criar links públicos contendo credenciais.
- `user_id` UUID opaco não substitui RLS. Operador não precisa conhecer senhas dos usuários após primeiro acesso.

## Testes/aceite
- Superadmin consegue logar (quando Etapa 3 estiver disponível) e é reconhecido no servidor.
- Usuário regular não pode se adicionar à tabela `platform_admins` nem solicitar operação de bootstrap.
- Reexecutar bootstrap não cria novos admins, não redefine senha silenciosamente e não duplica perfis.
- Scripts e README não contêm credenciais ou tokens privados; exemplos usam placeholders.
- Acesso admin não causa acesso automático ao histórico médico/financeiro de terceiros.

## Fora do escopo
- Painel administrativo gráfico, recuperação por e-mail, gestão de membros por interface e notificações.
