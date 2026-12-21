# Money Map

A phone-first personal finance tracker. Log what you **earn, spend, save and invest**, set monthly or running-total goals, and see how each month compares with your targets.

Built with Next.js (App Router), Tailwind CSS and Supabase (auth + Postgres with row level security). Deployed on Vercel. Add it to your phone's home screen to use it like an app.

## Features

- Quick add with big amount input and category chips (four kinds: earning, spending, saving, investing)
- Dashboard: unallocated money this month, savings rate, month-on-month change, spending by category, 6-month trend
- Goals: monthly caps (spending) or targets (saving, investing, earning), optionally per category, plus running-total goals with deadlines and a required-per-month hint
- Plan: dated investing/saving steps (one-off or monthly) to tick off once your broker's recurring investment has run; ticking logs the transaction. Target vs actual allocation by ticker, and TFSA room for the tax year (1 Mar to end Feb) and lifetime
- Accounts card for usernames and password hints (hints only, hidden until tapped)
- History with filters, search, edit/delete and CSV export
- Amounts in South African rand (ZAR)

## Setup

1. Run `supabase/schema.sql` in your Supabase project's SQL editor.
2. Copy `.env.example` to `.env.local` and fill in the project URL and publishable key.
3. `npm install && npm run dev`
4. On Vercel, set the same two environment variables.

After creating your own account, turn off new sign-ups in Supabase (Authentication → Sign In / Providers → "Allow new users to sign up") so the app stays personal. Row level security already keeps every user to their own rows.
