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

In `server/.env` set:
- `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`: two different long random strings
  (`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`)
- `SEED_ADMIN_PASSWORD`: your admin password (8+ characters)

Check it works:
- http://localhost:5000/api/health → API and database status
- http://localhost:5173 → website
- http://localhost:5173/admin → admin login (uses the seeded owner)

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
| 05-fabrics-admin | Built: admin list with stock, add, edit price/stock, photo upload, AI description (en/gu/hi, can read the photo), CSV price import |
| 06-visits | Built: team list, calendar (up to 6 weeks), add/confirm/reschedule/assign, mark done, route plan with samples to carry |
| 07-orders | Built: order from quote with advance, board by stage (late / due soon), stage moves, payments, monthly stats, weekly to-do insights, ask about your shop |
| 08-settings | Built: price rules (owner only can change) with an example price |

All 8 Bruno folders are built.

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
| Admin: Quotes | Built: list, measured sizes per window (re-price), discount / advance / validity, quote check, send on WhatsApp, PDF, create order |
| Admin: Visits | Built: week calendar (measure / fitting / samples), confirm time, assign, mark done, cancel; day route plan with samples to carry |
| Admin: Orders | Built: month numbers, this-week to-do, ask about your shop, board by stage, order sheet with stage moves, payments, timeline |
| Admin: Fabrics | Built: table with stock status, edit price / stock / visibility, photo upload, AI description in 3 languages, add fabric, CSV import |

Shop details (address, phone, WhatsApp, rating, reviews) live in `client/src/config/site.ts`. Values in [brackets] must come from the shop.
Photos in `client/public/images` are sample catalogue photos: confirm the shop may use them before going live.

AI is optional: add `ANTHROPIC_API_KEY` to `server/.env` for real AI replies. Without it the stylist uses simple built-in rules.

Automated tests: `npm test` (no database needed).
All names, phones and prices in seeds and Bruno are sample data.
