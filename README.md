# Quiz Web (React + TypeScript + Vite)

Projeto inicializado com base no PRD: deploy via Vercel e persistência no Supabase.

## Requisitos
- Node.js 20+
- npm 9+

## Instalação
1. Copie `.env.example` para `.env`.
2. Preencha:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. Instale dependências e rode em dev.

## Scripts
- `npm run dev` — inicia ambiente local.
- `npm run build` — build de produção.
- `npm run preview` — preview local do build.

## Estrutura inicial
- `src/lib/supabase.ts` — cliente Supabase.
- `questions.pt-BR.json` — base inicial de perguntas.
- `PRD-Quiz-Web-Copilot.md` — requisitos do produto.
- `supabase/migrations/202605110000_create_leaderboard.sql` — tabela `leaderboard` + RLS.

## Supabase (SQL)
1. Abra o projeto no Supabase.
2. Vá em SQL Editor.
3. Execute o conteúdo de `supabase/migrations/202605110000_create_leaderboard.sql`.
4. Execute também `supabase/migrations/202605110001_secure_leaderboard_submissions.sql`.
5. Verifique se as tabelas `public.leaderboard`, `public.quiz_questions` e `public.leaderboard_submission_log` foram criadas.
6. (Opcional) Execute `supabase/seeds/20260511_seed_leaderboard.sql` para popular o ranking inicial.

## Supabase Edge Function
O ranking remoto nao aceita mais `insert` direto do navegador. As submissões passam pela Edge Function `submit-leaderboard`, que recalcula a pontuacao no servidor e aplica controles basicos contra abuso.

1. Configure o secret `SUPABASE_SERVICE_ROLE_KEY` nas Edge Functions.
2. Faça o deploy da função:
   - `supabase functions deploy submit-leaderboard --no-verify-jwt`
3. Garanta que a migration `202605110001_secure_leaderboard_submissions.sql` ja tenha sido aplicada antes do deploy.
4. Se a função ou o Supabase estiverem indisponiveis, o app usa fallback local no navegador e informa isso na interface.

## Deploy
- Front-end: Vercel
- Banco/API: Supabase
- Configure as variáveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` no projeto da Vercel.
