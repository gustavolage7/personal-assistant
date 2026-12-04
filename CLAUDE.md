# Personal Assistant — Beta 1.0

Comunicação com o usuário em **português (PT-BR)**.

## Antes de qualquer coisa
Leia **`PLANO-DE-EXECUCAO.md`**: ele diz em que etapa o projeto está, o que
já foi feito e qual é a próxima ação. Ao terminar (ou se o limite de uso estiver
acabando), **atualize** a seção "Ponto atual", as subetapas marcadas e o
"Histórico de sessões", e faça commit.

## Regras
- Implementar **somente a etapa autorizada** pelo usuário (docs/assistente_beta_9_etapas/).
- Decisões técnicas: `DECISIONS.md`. Banco/permissões: `supabase/README.md`.
- **Nunca** ler, exibir ou registrar `secret.txt`, `.env*` ou senhas. Scripts podem usá-los, sem imprimi-los.
- Sem chaves secretas/`service_role` no frontend ou em variáveis `VITE_*`.
- Toda tabela nova: RLS + revoke de anon/authenticated + grants mínimos + teste negativo em `supabase/tests/rls/`.
- Componentes/hooks não importam o Supabase (regra de ESLint): usar `src/data/contracts`.

## Comandos
```bash
docker compose up -d --build              # app em http://localhost:5180
docker compose exec -T web npm run check  # lint + typecheck + testes + build
npm run test:db                           # migrations + RLS em Postgres descartável (host)
```
