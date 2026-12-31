# Musikkquiz 2026

A live music quiz: one phone per team, a host panel and a big screen.

| Page | For |
|---|---|
| `/` | Teams: join and answer |
| `/skjerm` | Big screen: QR code, questions, scoreboard |
| `/vert` | Host: questions, run the quiz, approve answers (needs `HOST_PIN`) |

Next.js on Vercel, Supabase for storage. Phones poll the server every 1.5 s.
Questions live only in the database, since this repo is public.

## Setup

1. `npm install && vercel env pull`, then add `HOST_PIN` to `.env.local`
2. Run `supabase/schema.sql` against the database
3. `npm run dev`, and `npm test` for the scoring rules
