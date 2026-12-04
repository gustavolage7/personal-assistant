# Etapa 8 — Configurações completas, grupos e permissões individuais

## Meta
Entregar gerenciamento pelo usuário de privacidade, compartilhamento, grupos familiares, membros, perfis gerenciados e preferências de notificações. Preservar independência dos módulos e proteção de informações privadas.

## Configurações pessoais
- Perfil: nome de exibição, timezone, idioma PT-BR, trocar própria senha (sem envio de e-mail), consultar novamente aviso do Beta, sair da conta.
- Preferências: módulos visíveis no próprio menu (ocultar ≠ apagar dados), notificações internas por categoria/antecedência, silenciar categorias, escolha do padrão de integração **sem ativá-la sem consentimento**.
- Privacidade: listar concessões ativas, com quem compartilhou, granularidade (ler/editar), revogar com efeito em consultas futuras; histórico de ações relevantes.

## Grupos
- Usuário autenticado pode criar grupo e ser administrador desse grupo; **admin de grupo não é admin da plataforma**.
- Gerenciar nome do grupo, membros, papéis, convites a usuários **já existentes**, aceite/rejeição e remoção. Não expor diretório público de contas ou buscar e-mail arbitrário sem salvaguardas; modelo recomendado: convite por identificador privado fornecido voluntariamente ao convidante ou solicitação intermediada pelo superadmin.
- Não permitir convidar usuário sem conta: apenas o superadmin da plataforma cria contas (painel na etapa 9 ou operação protegida até então).
- Convite aceito pelo convidado; somente memberships ativas conferem permissões de grupo. Revogar/sair invalida imediatamente concessões derivadas do grupo.
- Se o grupo tiver eventos/compras coletivos, permanecem com grupo. Registros privados sempre continuam com seu proprietário, mesmo após saída. Não copiar automaticamente o histórico de outro usuário ou de ex-grupo. Exportação/cópia futura necessita regras separadas e consentimento.
- Regra de múltiplos grupos: Beta pode limitar a 1 grupo ativo por usuário para simplicidade, mas schema e domínio não devem pressupor que propriedade dos dados depende disso; documentar se essa limitação for adotada.

## Perfis gerenciados e passagem futura de controle
- Grupo poderá criar perfil gerenciado (por exemplo, dependente fictício) sem credenciais Supabase; responsável autorizado cria/edita registros *em nome de* perfil, com `subject_managed_profile_id` e `created_by_user_id`.
- Separar role administrativa do grupo das permissões do responsável. Guardião autorizado pode ser adicionado/removido conforme regras explícitas; evitar escalonamento por autoconcessão indiscriminada.
- Perfil gerenciado não possui senha, portanto não há 'passar senha' no momento de crescimento. Planejar processo futuro de reivindicação/transferência para conta própria com autenticação, confirmação, auditoria e revisão das autorizações dos responsáveis. **Não implementar fluxo completo de maioridade no Beta**.
- Não usar dados reais de crianças no Beta, inclusive dados de saúde.

## Compartilhamento por registro
- Estados: `private` (padrão), `group` (membros ativos autorizados), `selected` (usuários específicos). Permissões independentes `read` e `edit` (editar implica ler), e `manage_share` somente titular/guardião autorizado conforme regra.
- Campos próprios: quem é proprietário, a quem o registro diz respeito, quem criou, grupo-contexto opcional e concessões. UI deve explicar quem verá, antes de salvar.
- Concessões por registro não propagam automaticamente a dados pessoais relacionados (ex.: compras visíveis não liberam cartão de crédito, agenda compartilhada não libera histórico médico).
- Ao compartilhar com um grupo, aplicar apenas a grupos dos quais o usuário é membro ativo e verificar permanência dos destinatários. Revogar deve impedir leitura inclusive via deep-link e APIs.
- Ao excluir membro, acesso futuro às informações compartilhadas cessa; mensagens/avisos antigos não devem conter detalhes sensíveis que permaneçam revelados indevidamente. Revisar materialização de notificações/preview.
- 'Permissões individuais' significa que filha pode compartilhar com mãe e não com pai/irmãos; permissões nunca herdadas automaticamente de chefe do grupo.

## Fluxos demonstrativos
1. Mãe cria grupo; pai aceita convite; filho fictício é perfil gerenciado. Administrador do grupo gerencia participantes, não tem acesso a financeiro privado do pai.
2. Filha seleciona somente mãe em um evento; mãe vê, pai não; revogar faz desaparecer sem deletar evento da filha.
3. Um registro privado de compra permanece privado; o usuário pode optar separadamente por criar despesa no financeiro pessoal/familiar autorizado.
4. Pai sai do grupo: mantém registros próprios; não acessa mais compras coletivas; grupo mantém registros que efetivamente lhe pertencem.
5. Dependente gerenciado tem um agendamento registrado pela mãe, mas exibido como pertencente ao perfil; auditoria atribui criação à mãe.

## Dados/policies
- Completar migrations de `groups`, `group_memberships`, `group_invitations`, `managed_profiles`, `managed_profile_guardians`, `record_shares`/ACLs específicas e `user_preferences`.
- Verificar RLS por **tabela e subregistro**, membership ativa e escopo de operação; não conceder 'UPDATE de qualquer registro do grupo' por padrão. Restringir definição de `owner_user_id`, `subject_managed_profile_id`, `created_by_user_id` e `group_id` para evitar personificação.
- Alterações de papel, aceite e criação de guardian executadas com validações server-side transacionais; auditoria de concessão/revogação; tratar racing de aceite/saída.

## Aceite
- Testes com A (mãe), B (pai), C (filha), D (fora do grupo): A e C compartilham seletivamente; B não consulta dados de C compartilhados só com A; D não consulta dados do grupo.
- Admin de grupo não altera senha de membro nem acessa Saúde/Financeiro sem concessão.
- Sair/remover membro cancela acessos à API imediatamente; os registros pessoais continuam disponíveis ao proprietário.
- Responsável autorizado registra para dependente; membro sem autorização recebe negativa de acesso.
- Preferências de sino/lembrete individuais, persistentes e independentes de outros membros.
