# Edge Functions

Operações **privilegiadas** do Beta (que exigem a chave secreta / service_role)
ficam aqui, executadas no servidor do Supabase — **nunca no frontend**.

Nenhuma função foi criada na Etapa 1. Previstas:

| Etapa | Função (proposta)        | Finalidade                                               |
|-------|--------------------------|----------------------------------------------------------|
| 2     | script de bootstrap (CLI) | Criar o superadministrador inicial (fora do navegador)  |
| 3     | `complete-first-access`  | Registrar aceite do aviso e liberar `must_change_password` |
| 9     | `admin-users`            | Criar/bloquear usuários e redefinir senhas (superadmin) |

Regras obrigatórias para toda função (doc 01 e 09):

1. Validar o JWT do chamador **explicitamente** (não presumir validação automática do runtime).
2. Verificar a autorização **no banco** (ex.: `platform_admins`), nunca por dado enviado pelo cliente.
3. Validar o corpo da requisição com schema; aceitar apenas o método HTTP esperado; CORS restrito.
4. Registrar auditoria em `admin_audit_log` **sem** senhas, tokens ou dados de módulos.
5. Segredos somente via `supabase secrets set` — nunca no repositório.
