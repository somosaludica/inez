# INEZ — instruções para o Claude

Smart links focados em campanhas + leitura de dados do Meta (anúncios e Instagram) para artistas. "INEZ powered by Lúdica", homenagem à avó do Bob. Construído e mantido pelo Bob (dono) com o Claude.

## Fontes da verdade
- Funções e decisões: doc do projeto `software/inez-funcoes-v2.md` (+ `software/inez-varredura-pre-codigo-v1.md`).
- Telas aprovadas: canvas "INEZ — telas da nova versão" (https://claude.ai/artifact/LQ7kra4oRoihfLtoeQH5mv).
- Se o código e esses documentos divergirem, pergunte ao Bob antes de mudar qualquer um.

## Stack
- Next.js 16 (App Router, `src/`), React 19, TypeScript. Estilo do painel em `src/app/painel.css` (linha nova: vidro, tema escuro/claro, só Poppins). Página do fã em `public/fa.css` + `public/fa.js`.
- Supabase (Postgres, login). Clientes em `src/lib/supabase/`. `src/proxy.ts` protege `/painel` e renova a sessão.
- Vercel (região gru1) com crons em `vercel.json`. Domínio: inez.somosaludica.com.

## Regras que não podem quebrar
1. **Cada um vê só o que é seu**, por RLS no banco (`supabase/migrations`), nunca só na tela. Papéis: dono (tudo), gestor (filtro, anúncios, Meta, links, relatórios; não vê lista nem apaga fã), artista (vê tudo do próprio, conecta as próprias redes, exporta a lista de fãs; não mexe em filtro nem anúncios).
2. **Tudo automático**: a origem do acesso sai do endereço (src, utm, fbclid) e do app em que a página abriu. Nunca pedir ao artista para marcar link de bio, stories etc.
3. **Do Meta, só o que o Meta entrega**: nada de parâmetros nos anúncios, nada escrito nas campanhas, sem cruzamento próprio de cliques por anúncio. O app só pede permissões de leitura.
4. **Filtro de robôs** por artista, liga e desliga, com histórico. Desligado: tudo conta e o motivo fica anotado. A equipe logada nunca conta, a não ser em "testar como fã" (2 horas).
5. **Navegador e servidor mandam o mesmo event_id** ao Meta (pixel + API de Conversões); o clique do fã nunca espera o Meta (envio em `after()` + fila `meta_envios` + cron).
6. Chave secreta do Supabase, token da API de Conversões e App Secret do Meta: só em variáveis da Vercel e no banco (tabelas sem acesso pelo painel). Nunca no código, no chat ou em documentos.
7. Privacidade (LGPD): IP apagado em 30 dias (`limpar_dados_antigos`), consentimento do fã gravado com o texto exato, caixa desmarcada por padrão.
8. Não apagar o plugin antigo (ouvir.somosaludica.com): ainda tem campanhas rodando.

## Banco
- Migrações numeradas em `supabase/migrations/NNNN_nome.sql`; nunca editar uma que já rodou em produção, criar a próxima.
- Toda tabela nova: `enable row level security`, políticas e `grant` para `authenticated` (nunca `anon`); o projeto aplica privilégio padrão a anon, então revogar.
- Testar migração num Postgres local com o stub de `auth` antes de enviar, fazendo os inserts como `authenticated` (não como superusuário).
- Insert em `artistas` NÃO pode usar `.select()` (RETURNING): a política de leitura não enxerga a linha nova no mesmo comando. Inserir e depois buscar pelo slug.

## Comandos
- `npm run dev` · `npm run build` · `npm test` (Node test runner, `tests/*.test.ts`).

## Estilo
- Português do Brasil, tom direto. Paleta: preto #060e14, vinho #7b1418, laranja #f3901f/#ff8025, creme #f7f1e6. Poppins.
- Três níveis de leitura na mesma página (1 artista, 2 manager, 3 backoffice). Gráficos com número ao passar o mouse/tocar.
- Nada pode sobrepor nada; quebras de linha certas. Acessível: botões de verdade, alvos de 44px, contraste 4.5:1.
- Marcas de plataformas aparecem como texto (não desenhar logos de terceiros).
