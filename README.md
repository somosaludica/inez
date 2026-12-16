# INEZ

Smart links para campanhas de música + leitura dos dados do Meta. INEZ powered by Lúdica.

## Colocar no ar (primeira vez)

### 1. Supabase
1. Novo projeto `inez` na organização Lúdica, região **South America (São Paulo)**.
2. SQL Editor: rode `supabase/migrations/0001_base.sql`, depois `0002_painel.sql`.
3. Authentication › Sign In / Providers › Email: **desligue "Allow new users to sign up"** (só entra quem a Lúdica convida).
4. Authentication › Users › Add user: seu e-mail e senha, com "Auto Confirm User".
5. SQL Editor: rode `supabase/primeiro_dono.sql` trocando `SEU_EMAIL_AQUI`.
6. Authentication › URL Configuration: Site URL `https://inez.somosaludica.com`; Redirect URLs `https://inez.somosaludica.com/auth/confirmar`.
7. Project Settings › API: copie a URL, a chave anon (pública) e a chave secreta (service_role) para a Vercel. A secreta nunca vai para o chat.

### 2. Vercel (time Ludica)
1. Add New › Project › importar `somosaludica/inez`.
2. Environment Variables: as do `.env.example`, com valores reais (`INEZ_SEGREDO` e `CRON_SECRET`: dois valores aleatórios diferentes, 32+ caracteres).
3. Deploy. Depois, Settings › Domains › `inez.somosaludica.com`.

### 3. DNS (HostGator, zona somosaludica.com)
- CNAME `inez` → o valor que a Vercel mostrar (normalmente `cname.vercel-dns.com`).

### 4. App do Meta
Siga `software/inez-guia-app-meta-v2.md` (projeto Lúdica). Depois cole `META_APP_ID` e `META_APP_SECRET` na Vercel e faça Redeploy.

## Desenvolvimento
```
npm install
cp .env.example .env.local   # preencha
npm run dev
npm test
```

## Como funciona o caminho do clique
1. Fã abre `inez.somosaludica.com/<artista>/<música>`. A página pede uma prova (`/api/f/ola`), que também grava os cookies do visitante e do Meta.
2. Ao abrir, avisa uma visita "sem sinal"; quando a pessoa interage ou fica 2,5 s com a página visível, vira visita e o Meta recebe PageView (navegador + servidor, mesmo ID).
3. Ao tocar numa plataforma, `/api/f/ir` registra, avisa o Meta ("Ouvir") depois de responder e redireciona na hora.
4. Ao voltar para a página, aparece a tela de retorno: seguir a playlist, deixar o e-mail (consentimento), ouvir em outra plataforma.
