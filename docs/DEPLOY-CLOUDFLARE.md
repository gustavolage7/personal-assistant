# Publicar o app no Cloudflare Pages (grátis)

> Já publicado em **https://personal-assistant-d11.pages.dev** (2026-12-04).
> Este guia serve para refazer a configuração, se necessário.

Resultado: o app fica acessível em um endereço como
`https://assistente-beta.pages.dev`, atualizado sozinho a cada push na `main`.
O repositório continua **privado**. Custo: zero (não pede cartão).

Tempo estimado: 15–20 minutos, uma única vez.

---

## Parte 1 — Criar a conta no Cloudflare (≈5 min)

1. Acesse **https://dash.cloudflare.com/sign-up**.
2. Informe e-mail e uma senha e clique em **Sign up**.
3. Confirme o e-mail pelo link que o Cloudflare enviar.
4. Se o painel perguntar o que você quer fazer ou oferecer "adicionar um
   domínio/site", **pule**: não precisamos de domínio próprio.

## Parte 2 — Conectar o GitHub (≈5 min)

1. No menu lateral esquerdo, clique em **Workers & Pages**.
   (Se não aparecer, procure em **Compute (Workers)** → **Workers & Pages**.)
   No painel novo fica em **Build → Compute → Workers & Pages**.
2. Clique em **Create application** (ou **Create**).
3. A tela abre no fluxo de **Workers** ("Make something new"). **Não** use
   esse fluxo: clique no link do rodapé *"Need to use the legacy Pages
   workflow? **Continue to Pages**"*.
4. Clique em **Import an existing Git repository** (ou **Connect to Git**).
5. Clique em **Connect GitHub**. Abre uma janela do GitHub:
   - entre com a conta **gustavolage7** (a pessoal);
   - em **Repository access**, escolha **Only select repositories** e marque
     somente **personal-assistant**;
   - clique em **Install & Authorize**.
6. De volta ao Cloudflare, selecione o repositório **personal-assistant** e
   clique em **Begin setup**.

## Parte 3 — Configurar o build (≈5 min)

Preencha exatamente assim:

| Campo | Valor |
|---|---|
| Project name | `assistente-beta` (vira o endereço `assistente-beta.pages.dev`; se já existir, escolha outro) |
| Production branch | `main` |
| Framework preset | `None` |
| Build command | `npm run build` |
| Build output directory | `dist` |

Abra **Environment variables (advanced)** e adicione **três** variáveis
(botão **+ Add variable**):

| Variable name | Value |
|---|---|
| `VITE_SUPABASE_URL` | o mesmo valor do seu arquivo `.env` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | o mesmo valor do seu arquivo `.env` (começa com `sb_publishable_`) |
| `NODE_VERSION` | `24` |

> ⚠️ **Nunca** coloque aqui a chave do `secret.txt` (`sb_secret_...`). Só as
> duas acima, que são públicas por natureza (vão para o navegador de qualquer
> forma). Se alguém tentar, o build falha de propósito.

Clique em **Save and Deploy**. O primeiro build leva de 1 a 3 minutos.

## Parte 4 — Testar (≈2 min)

1. Quando aparecer **Success**, clique no endereço `https://….pages.dev`.
2. Deve abrir a tela **Entrar**. Entre com sua conta: você vai direto ao Início
   (o primeiro acesso já foi feito).
3. Abra direto um endereço interno, ex.: `https://….pages.dev/configuracoes`,
   e recarregue a página (F5): deve continuar funcionando (sem erro 404).

Pronto. A partir daqui, todo push na `main` publica sozinho; as outras
branches geram endereços de pré-visualização separados.

---

## Se algo der errado

| Sintoma | O que fazer |
|---|---|
| Build falha com erro de Node/npm | Confira se a variável `NODE_VERSION` = `24` foi criada; em **Settings → Variables**, ajuste e clique em **Retry deployment** |
| Build falha com "[seguranca] A variável ... parece conter um segredo" | Uma chave secreta foi colocada nas variáveis. Remova-a e use só a `sb_publishable_` |
| Página abre mas mostra "Aplicativo não configurado" | Faltam as variáveis `VITE_...` ou foram digitadas errado. Corrija e faça **Retry deployment** (variáveis só valem para builds novos) |
| Página em branco | Mande um print do console (F12) |

Em qualquer dúvida, mande um print da tela.
