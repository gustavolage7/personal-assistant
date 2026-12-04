# Etapa 3 — Login, primeiro acesso, aviso do Beta e configurações básicas

## Meta
Implementar fluxo de autenticação robusto para contas **criadas pelo administrador**, com senha provisória, troca obrigatória, aceite do aviso experimental, proteção de rotas e configurações pessoais iniciais. **Não oferecer cadastro público ou recuperação por e-mail.**

## Telas e estados
1. **Login:** e-mail e senha; mostrar/ocultar senha, validação, feedback de credencial inválida sem revelar existência de conta, carregamento e prevenção de tentativas repetidas. Sem botão 'Criar conta'.
2. **Gate de primeiro acesso:** após autenticação, antes de qualquer módulo, apresentar aviso completo (requer aceite versionado) e troca de senha temporária; ambos obrigatórios, ordem visual pode ser aviso → senha.
3. **Dashboard inicial:** exibir atalhos aos quatro módulos, notificações e Feedback; conteúdos vazios ou dados fictícios do próprio usuário sem presumir uso de todos os módulos.
4. **Configurações básicas:** nome de exibição, timezone, idioma (PT-BR inicial), alteração voluntária de senha autenticada e link 'Sobre o Beta / Avisos importantes'.
5. **Logout:** encerra sessão; retorno a login; tratamento de token expirado e de conta bloqueada.
6. **Acesso perdido:** texto 'Solicite redefinição ao responsável pelos testes' (sem URL de recuperação por e-mail); nenhum mecanismo de troca de senha de terceiros aqui.

## Texto funcional de aviso no primeiro acesso (usar copy editável/versionada)
> **Ambiente experimental.** Este aplicativo é um Beta fechado para avaliar funcionalidades, navegação e utilidade. Não insira diagnósticos, medicamentos reais, dados bancários, documentos pessoais, senhas, dados de crianças ou outras informações sensíveis. Utilize descrições genéricas ou fictícias (ex.: “Ir ao médico”). Registros podem sofrer alterações, indisponibilidade ou exclusão ao fim dos testes. Notificações aparecem somente dentro do aplicativo, não por e-mail ou celular. Você poderá reencontrar este aviso em Configurações > Sobre o Beta. Para problemas, use Feedback.

Requer checkbox/ação explícita para confirmar ciência; registrar `notice_version`, `accepted_at`, `user_id`; avisos revisados podem exigir novo aceite. Não tratar o aviso como renúncia a direitos legais. Disponibilizar política resumida de dados, finalidade, contato e retenção a ser preenchida pelo operador antes dos testes.

## Senhas e sessão
- Supabase Auth é único gestor de senhas; nunca salvar senha legível em `profiles`, logs, localStorage próprio ou SQL.
- `must_change_password=true` no provisionamento; permitir somente tela de onboarding até redefinir; marcar `false` por operação server-side segura após troca efetiva. Não confiar no cliente para remover o bloqueio.
- Quando houver troca de senha em Configurações, solicitar reautenticação quando exigida pela plataforma; tratar falhas e sessão invalidada. Evitar fluxo que force envio de e-mail.
- Gerenciar refresh/expiração de sessão e proteção contra acesso por URL direta. No mobile browser, considerar bloqueio de interface após inatividade como aprimoramento posterior; Beta sem prometer segurança de biometria.
- Minimizar exposição de tokens; preferir biblioteca oficial e recomendações de segurança da plataforma. Não expor API key privilegiada.

## Autorização básica
- Rotas privadas exigem sessão válida + perfil ativo + aviso aceito + senha trocada.
- Superadmin e membro comum veem o mesmo app normal; somente superadmin terá rota de gestão na Etapa 9.
- A pessoa não altera flags privilegiadas no próprio `profiles` mediante update genérico: whitelists por coluna / RPC/Edge Function.
- Toda mudança de identidade sensível mantém trilha de auditoria sem valores secretos.

## Conexões com outras etapas
- Sino de notificações/Feedback podem apresentar tela preparada; integração persistente entra junto das etapas 4 e transversais. Não conectar e-mail.
- Atualizar avatares/fotos e outros uploads ficam fora do Beta para reduzir superfície de risco/custo.
- Configuração granular de grupos e compartilhamento fica para Etapa 8.

## Testes/aceite
- Novo usuário não consegue acessar dashboard antes de aceitar aviso e trocar senha; refresh, deep link e request direta não burlam bloqueio.
- Após aceitar/trocar, a configuração persiste e não repete sem mudança de versão do aviso.
- Usuário A não edita nome/senha/config de B. Usuário bloqueado não entra.
- Não há sign-up nem função de recuperação por e-mail; usuário sem acesso encontra instrução para contatar admin.
- Alteração de senha invalida uso da senha antiga; logout remove sessão atual; mensagens não revelam se conta existe.
- Layout responsivo no desktop e celular.
