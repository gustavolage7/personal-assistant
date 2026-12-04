# Etapa 9 — Painel restrito do superadministrador do Beta

## Meta
Criar uma área exclusiva para **o seu usuário superadministrador** para provisionar e gerenciar contas de testadores, redefinir senhas quando esquecidas, consultar feedback, monitorar operação do Beta e apoiar backup, sem expor dados privados dos participantes.

## Regras de privilégio
- Superadmin da plataforma definido por `platform_admins`; verificação server-side obrigatória em TODA operação privilegiada, não apenas em rota/ícone/flag local.
- Administrador de grupo familiar **não tem** acesso ao painel global nem aos comandos de criação/recuperação de contas.
- O painel não permite navegar livremente histórico financeiro/médico pessoal de participantes. A listagem administrativa mostra apenas metadados necessários: identidade de acesso, nome de exibição, status, última atividade quando disponível, grupos em que participa conforme necessidade operacional e consentimento/política do Beta.
- Chave service_role/segredos somente na Edge Function/servidor seguro, jamais em bundle React. Não registrar senhas temporárias em logs/auditoria.

## Telas e operações
1. **Visão geral:** contas ativas/bloqueadas, grupos, feedbacks pendentes, falhas operacionais agregadas e data do último backup registrada. Não exibir conteúdo privado dos módulos.
2. **Usuários:** lista paginada/filtrável por nome/status; visualizar id, email usado para login, estado de primeiro acesso e bloqueio; pesquisa protegida para superadmin.
3. **Criar usuário:** preencher e-mail, nome, senha inicial temporária forte gerada ou informada pelo administrador, verificação de unicidade, `must_change_password=true`, conta confirmada conforme API sem envio de e-mail, `profiles` criado. Mostrar senha provisória uma única vez, com aviso de entrega por canal seguro; não permitir reexibição posterior.
4. **Redefinir senha:** superadmin identifica solicitante fora do sistema, confirma ação, gera nova senha provisória, revoga sessões anteriores quando suportado/configurado, força troca no próximo login; auditoria do evento sem o conteúdo da senha. Se sessões existentes não forem invalidadas automaticamente pelo provedor, adotar revogação/expiração apropriada e **testar**.
5. **Bloquear/desbloquear usuário:** impedir novos acessos e revogar efetivamente o acesso quando necessário (não apenas esconder menus). Prevenir auto-bloqueio acidental do único superadmin.
6. **Feedback:** consultar categoria, módulo, relato, data, estado aberto/em análise/resolvido/descartado, nota administrativa; usuários normais veem seus próprios feedbacks. Não exigir anexos nem capturar telas automaticamente.
7. **Operação:** mostrar status das rotinas de notificações (última execução/erros/duplicações), orientação de exportação e backup, checklist de manutenção. Backup completo não precisa ser disparado pelo navegador; documentar comando seguro offline.

## Segurança no backend
- Edge Functions com JWT válido e verificação segura da role `platform_admins` (role consultada em banco com privilégio adequado). Implementar proteção contra chamadas anônimas e spoofing do ID alvo. Exigir método HTTP adequado, schema de validação, limite de tentativas e log de autoria.
- Se operação de Auth e perfil ocorrerem em serviços separados, tratar falha parcial (ex.: Auth criou conta e insert profile falhou) com compensação ou reconciliação; não afirmar atomicidade se não existir.
- Para reset, usar API administrativa segura da versão atual do Supabase; não guardar senhas; proteção CSRF quando pertinente ao mecanismo de autenticação adotado e cuidado com CORS.
- Registros de auditoria incluem `actor_admin_user_id`, `target_user_id`, ação, timestamp e resultado; sem password/token/PII desnecessária.
- Monitorar rate limiting e prevenir que admin crie quantidade ilimitada de contas acidentalmente.

## Sem recuperação por e-mail
- No login, instruir testador a procurar o operador do Beta.
- O administrador redefine pelo painel e comunica senha provisória por canal privado. O usuário altera obrigatoriamente na primeira entrada após reset.
- Não configurar SMTP, remetente, templates de recuperação, push nem envio de lembretes por email.

## Testes e aceite
1. Apenas superadmin vê e acessa painel; membro comum/admin de grupo recebe 403 mesmo chamando função diretamente e manipulando rotas.
2. Novo testador é criado e consegue fazer onboarding sem qualquer e-mail transacional.
3. Ao redefinir senha, senha anterior não funciona; sessão anterior é revogada/limitada conforme política testada; nova senha exige troca.
4. Superadmin pode bloquear usuário e impedir acesso; não pode remover o último superadmin sem confirmação/processo de emergência.
5. Feedback aparece na área administrativa, e usuário comum não lê feedback de terceiros.
6. Operações críticas deixam auditoria, sem vazamento de segredos, e têm mensagem de erro clara.

## Entrega de encerramento da primeira versão
- README passo a passo de provisionamento, operação de 3–10 usuários, backup/restauração, acesso ao Beta, como recolher feedback, como limpar dados ao encerrar.
- Matriz de permissões documentada e testes automatizados positivos/negativos.
- Lista de funcionalidades que ficam para produto definitivo: Laravel, mobile, IA, uploads, e-mail/push, assinaturas e eventual migração dos dados.
