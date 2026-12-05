# Dantha Capital

Dantha Capital is a personal finance and productivity app with account-scoped transactions, tasks, notes, receipt scanning, and the Masacika assistant.

## Local setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` for your Supabase project.
3. Run [`supabase/schema.sql`](./supabase/schema.sql) in the Supabase SQL Editor to create the account-isolated tables and Row Level Security policies.
4. Start the app with `npm run dev`. Gemini chat and receipt analysis can use the `VITE_GEMINI_API_KEY` environment fallback, or a personal Gemini API Key entered in Masacika settings.

Never commit `.env` or service-role credentials. The app only needs the Supabase project URL and public anon key; Row Level Security protects user data.
