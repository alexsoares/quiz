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
- `supabase/migrations/20260511_create_leaderboard.sql` — tabela `leaderboard` + RLS.

## Supabase (SQL)
1. Abra o projeto no Supabase.
2. Vá em SQL Editor.
3. Execute o conteúdo de `supabase/migrations/20260511_create_leaderboard.sql`.
4. Verifique se a tabela `public.leaderboard` foi criada com RLS habilitado.
5. (Opcional) Execute `supabase/seeds/20260511_seed_leaderboard.sql` para popular o ranking inicial.

## Deploy
- Front-end: Vercel
- Banco/API: Supabase
- Configure as variáveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` no projeto da Vercel.
