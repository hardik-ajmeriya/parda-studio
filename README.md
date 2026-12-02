# Parda Studio

Made-to-measure curtain shop: customer website with a Design & Quote studio and AI stylist, plus an admin panel for the shop.
MERN stack in TypeScript, built step by step and tested with Bruno.

| Folder | What it is |
|---|---|
| `client` | React + Vite + TypeScript: customer website and admin panel |
| `server` | Express 5 + MongoDB (Mongoose) API |
| `bruno` | Bruno collection for every endpoint (open this folder in Bruno) |
| `docker-compose.yml` | Local MongoDB |

## Run it on your PC (Windows)

Needs Node 20+ and Docker Desktop.

```powershell
cd "D:\Portfolio Projects\parda-studio"
npm install
copy server\.env.example server\.env          # then edit server\.env
npm run db:up                                  # starts MongoDB in Docker
npm run seed                                   # owner login + sample fabrics + sample price rules
npm run dev                                    # API :5000 + website :5173 together
```

Using MongoDB Atlas instead of Docker: put the `mongodb+srv://…` string in `MONGO_URI` and run `npm run db:check`. Setup steps: [DEPLOY.md](DEPLOY.md#1-mongodb-atlas).

In `server/.env` set:
- `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`: two different long random strings
  (`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`)
- `SEED_ADMIN_PASSWORD`: your admin password (8+ characters)

Check it works:
- http://localhost:5000/api/health → API and database status
- http://localhost:5173 → website
- http://localhost:5173/admin → admin login (uses the seeded owner)

## Deploy (Vercel + Render)

Website on Vercel, API on Render, database on MongoDB Atlas, all on free plans. Step by step: **[DEPLOY.md](DEPLOY.md)**.

| File | Purpose |
|---|---|
| `render.yaml` | Render Blueprint for the API (build, start, health check, env vars) |
| `client/vercel.json` | Vercel build + rewrites `/api` and `/uploads` to Render |
| `.github/workflows/ci.yml` | Typecheck, tests and build on every push |
| `.github/workflows/keep-alive.yml` | Keeps Render awake (every 10 min) and Atlas active (daily heartbeat) |

**Public demo:** with `DEMO_MODE=true` the admin login shows one-tap Owner / Staff / Fitter demo logins, and the
sample data (19 leads, 18 quotes, 9 orders, 11 visits, 18 fabrics with stock history) resets every 6 hours.
Locally: `npm run seed:demo`.

## Test with Bruno

1. Bruno → Open Collection → `bruno` folder → environment **local**.
2. Set the secret `adminPassword` to the same value as `SEED_ADMIN_PASSWORD`.
3. Run `01-auth` top to bottom.

## Progress

| Bruno folder | Status |
|---|---|
| 01-auth | Built |
| 02-public | Built: fabrics, price estimate, create quote, quote link, book visit, AI stylist |
| 03-leads | Built: list with counts, detail (quote + visits + AI chat), walk-in, status, AI summary, AI reply |
| 04-quotes | Built: list, detail, measured sizes (auto re-price), discount and terms, quote check, WhatsApp link, PDF |
| 05-fabrics-admin | Built: admin list with stock, add, edit, photo upload / reorder / delete, stock received + stock count with history, AI description (en/gu/hi, can read the photo), CSV price import |
| 06-visits | Built: team list, calendar (up to 6 weeks), add/confirm/reschedule/assign, clash warnings, mark done, route plan with samples to carry; fitters see only their own visits |
| 07-orders | Built: order from quote with advance (takes fabric out of stock), board by stage (late / due soon), stage moves (cancel puts stock back), payments, due date, schedule fitting, ask for review, monthly stats, weekly to-do insights, ask about your shop |
| 08-settings | Built: price rules (owner only can change) with an example price, website stock rules, team (add, role, reset password, switch off), change my password |

All 8 Bruno folders are built (58 requests).

Stock never changes without a log line: orders take fabric out, cancelled orders put it back, and every restock or count is in the fabric's history.

## Website (client)

| Page | Status |
|---|---|
| Home | Built: live quick price, rooms rail, fabric prices from the API, live AI stylist chat (EN/ગુ/हि), mobile menu |
| Design & Quote studio | Built: several windows, product, fabric by quality, sheer layer, style, lining, rod/track, size in cm or inches, live price per window and total, AI stylist that can apply a fabric, quote form, draft kept in the browser |
| Quote page | Built: the customer's private link with every line, total and PDF |
| Admin: Leads | Built: list with KPIs, search and status filter, lead detail with AI summary, their design, AI chat, notes, status, suggested WhatsApp reply (EN/ગુ/हि), book a visit, add walk-in |
| Collection (/curtains, /fabrics) | Built: category chips, filters (quality, light, colour) kept in the URL, sort, fabric cards, AI tile, compare qualities |
| Fabric detail (/fabrics/:slug) | Built: photo gallery, description in EN/ગુ/हि when written, price + estimate for a typical window, colours, specs, pairs well with, similar |
| Book visit (/visit) | Built: form with date, time slot, windows, needs; linked to a quote via ?quote=; confirmation |
| Admin: Quotes | Built: list, measured sizes and fabric change per window (re-price), discount / advance / validity, quote check, send on WhatsApp, PDF, create order with low-stock warnings |
| Admin: Visits | Built: week and list view, filter by team member, click an empty slot to book, waiting-for-a-time strip, new visit for a lead / order / new customer, clash warnings, confirm on WhatsApp, call and directions, mark done, cancel; day route plan in Google Maps with samples to carry; fitter mode |
| Admin: Orders | Built: month numbers, this-week to-do, ask about your shop, board by stage, order sheet with quote link, call / WhatsApp, stage moves, due date, schedule fitting, payments, ask for a Google review, timeline |
| Admin: Fabrics | Built: table with stock status; fabric panel with Details (full edit, colours), Stock (received, stock count, history), Photos (upload, main photo, order, delete), Description (AI in 3 languages); add fabric, CSV import |
| Admin: Settings | Built: price rules, website stock rules (hide out-of-stock, block quotes), team and roles, my account |
| Out of stock on the website | Built: badge in the collection, notice + WhatsApp on the fabric page, not offered in the studio or by the AI stylist |

Shop details (address, phone, WhatsApp, rating, reviews) live in `client/src/config/site.ts`. They are filled with demo values (the shop is fictional and the site says so); a real shop replaces them and sets `VITE_DEMO=false`.
Photos in `client/public/images` are sample catalogue photos: confirm the shop may use them before going live.

AI is optional: add `ANTHROPIC_API_KEY` to `server/.env` for real AI replies. Without it the stylist uses simple built-in rules.

Automated tests: `npm test` (no database needed).
All names, phones and prices in seeds and Bruno are sample data.
