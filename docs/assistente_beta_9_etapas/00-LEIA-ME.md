# Assistente pessoal — Beta fechado | Guia mestre para Claude

**Versão da especificação:** 2.0 — 19/11/2026. **Natureza:** protótipo funcional para teste privado durante alguns meses, não produto público nem sistema adequado ao armazenamento de informações sensíveis reais.

## Objetivo e público
Testar com um pequeno grupo de familiares/amigos a usabilidade e utilidade de quatro módulos: Agenda, Financeiro, Compras e Saúde. Usuários reais autenticados, grupos reais, permissões efetivas e dados **fictícios ou genéricos**. Receber sugestões, bugs e comportamentos inesperados. Preservar a maior parte possível do frontend para a versão comercial.

## Regras de produto — não reinterpretar
1. **Módulos independentes:** nenhum obriga o uso/cadastro de outro. As integrações só ocorrem se o usuário optar explicitamente; não configurar cartão não impede registrar despesa no cartão; compra não exige lançamento financeiro.
2. **Privado por padrão:** os dados pessoais de um usuário não são automaticamente visíveis ao grupo. Compartilhar com o grupo ou membros escolhidos exige autorização explícita por registro. Permissão de ler ≠ permissão de editar. Administrador de grupo não vê Saúde/Financeiro privados por ser administrador.
3. **Distinguir identidade de perfil:** conta autenticada Supabase Auth é uma pessoa que acessa; perfil gerenciado (ex.: criança) é representado por responsável autorizado, sem senha própria. Identificar sempre sujeito do registro e usuário que realizou a ação. Transferir controle quando crescer é evolução futura, não compartilhar senha.
4. **Propriedade não depende do grupo:** ao sair, usuário mantém registros pessoais; vínculo com grupo e suas ACLs podem cessar. Registros genuinamente coletivos pertencem ao grupo; não copiar históricos privados de terceiros. Não transferir automaticamente dados entre grupos.
5. **Sem cadastro público e sem e-mails no Beta:** apenas superadministrador da plataforma cria contas com senha provisória e entrega credenciais por canal seguro. Participantes só vinculam contas já existentes aos grupos mediante aceitação. Não enviar e-mail de ativação, recuperação nem lembrete; não depender de SMTP.
6. **Primeiro acesso obrigatório:** exibir aviso versionado de ambiente experimental e exigir troca da senha provisória antes dos módulos. Aviso também acessível depois no menu.
7. **Notificações apenas in-app:** ícone de sino, histórico persistente, lida/não lida, links internos; lembretes gerados por rotina do servidor com deduplicação. Não enviar notificações para e-mail, telefone, push ou navegador (Beta). Avisos aparecem ao abrir app; não prometer alerta com app fechado.
8. **Sem IA, sem anexos de exames, sem cobrança/assinatura:** grupos liberados a todos os convidados do Beta; sem meios de pagamento. Saúde somente registros de teste genéricos/fictícios e avisos reforçados.
9. **Feedback:** menu Sugestões/Problemas com categorias sugestão, bug e comportamento inesperado; proprietário vê seus envios e superadmin faz triagem.
10. **Segurança básica real:** Supabase Auth e RLS em todas as tabelas públicas, policies com verificações de proprietário/ACL/membro ativo; senhas geridas pelo Auth; operações administrativas apenas no servidor; nenhum segredo administrativo no frontend.

## Stack do Beta e futuro
- **Agora:** React, TypeScript, Vite, React Router, biblioteca de componentes consistente/acessível, Supabase Auth + PostgreSQL (RLS, migrations SQL, Edge Functions para operações privilegiadas), hosting de estáticos gratuito adequado a termos de uso, GitHub privado inicialmente.
- **Mais tarde:** React web, React Native/Expo mobile, Laravel REST, MySQL. Não implementar Laravel nem apps nativos no Beta.
- **Reutilização:** `domain/` (tipos/regras) + `data/contracts/` (interfaces) + `data/supabase/` (adapters), hooks/queries/formulários independentes de chamadas diretas ao Supabase; contratos substituíveis por adaptadores de API Laravel. Evitar overengineering e camadas sem utilidade.
- **Banco:** valores monetários em centavos inteiros ou numeric decimal exato; datas UTC + timezone IANA; IDs UUID; índices adequados. Políticas RLS e testes negativos obrigatórios.

## Sequência travada das nove etapas
1. Fundação e arquitetura.
2. Criar usuário inicial superadministrador.
3. Login, primeiro acesso, avisos e configurações básicas.
4. Agenda e início das notificações internas.
5. Financeiro.
6. Compras.
7. Saúde (sem arquivos).
8. Configurações completas, grupos, perfis gerenciados e permissões individuais.
9. Painel exclusivo do superadministrador para usuários e redefinição de senhas.

**Dependências antecipadas:** para as etapas 2–7 funcionarem com segurança, a etapa 1 já prepara o schema e as policies-base de contas, grupos, propriedade e compartilhamento. Isso NÃO significa implementar as telas completas da etapa 8 antes da hora. A rotina técnica de criação do admin na etapa 2 não deve se confundir com a interface de gestão da etapa 9. Um fluxo operacional restrito pode criar convidados até que o painel exista.

## Requisitos transversais e definição de pronto
- Tela responsiva em celular e desktop; acessibilidade básica (labels, foco, teclado), carregamento/erro/vazio, feedback de ações, prevenção de envio duplicado.
- Regras documentadas: confirmação antes de ações destrutivas, auditoria de ação sensível, timestamps de criação/alteração, propriedade e vínculo de grupos.
- Nenhuma chave `service_role`/segredo Supabase em código público/variáveis `VITE_*`. No browser somente chave pública/publishable; funções privilegiadas devem autenticar e autorizar no servidor.
- Testes de uso com pelo menos: dois usuários no mesmo grupo e um terceiro fora; testes de vazamento por alteração de IDs, de joins, de revogação e de tentativa de executar função privilegiada sem autorização.
- SQL versionado em `supabase/migrations/`, seeds **somente fictícios**, backup/exportação periódica e restauração testada; não armazenar credenciais ou dados sensíveis nos backups do repositório.
- Logs sem senhas/tokens/dados médicos; mecanismos de limpeza/encerramento do Beta e política de retenção; simples aviso de privacidade/uso experimental.
- A cada etapa: entregar relatório de arquivos, migrations, decisões, testes e pendências; **não avançar à próxima etapa automaticamente**.

## Recomendação de pastas
```text
src/
  app/                    # providers, rotas, guards
  layouts/                # auth, app
  features/{auth,admin,groups,agenda,finance,shopping,health,notifications,feedback}/
  components/ui/
  domain/                 # entidades e regras independentes
  data/contracts/         # interfaces de repositório
  data/supabase/          # implementação beta
  lib/                    # datas, dinheiro, supabase client, validação
  hooks/
  styles/
supabase/{migrations,functions}/
tests/{unit,integration,e2e}/
docs/
```

## Decisões de escopo para não inventar durante codificação
- Beta fechado por convite operacional; sem sign-up público, sem SMTP, sem recuperação por e-mail.
- Nenhum dado médico real nem upload de arquivo. Usuários serão orientados a usar só exemplos genéricos, porém aplicar RLS efetivo.
- Lembrete in-app depende de registro no banco; envio de e-mail e push ficam explicitamente fora.
- O módulo Saúde **não** fornece diagnósticos, recomendações clínicas ou inferência de doença. O financeiro não acessa conta bancária nem agrega transações automaticamente.
- Eventuais valores de preço de planos e custos de IA são apenas ideias futuras, não funcionalidades do Beta.

## Ordem de leitura recomendada ao Claude
`00-LEIA-ME.md` + documento da etapa atual + arquivos das etapas concluídas (ou seus contratos). Respeitar critérios de aceite. Ao descobrir ambiguidade, registrar decisão conservadora que não comprometa privacidade; sinalizar em relatório, sem aumentar escopo.
