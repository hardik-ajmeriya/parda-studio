# Parda Studio

Made-to-measure curtain shop: customer website with a Design & Quote studio and AI stylist, plus an admin panel for the shop.
MERN stack in TypeScript, built step by step and tested with Bruno.

| Folder | What it is |
|---|---|
| `apps/api` | Express 5 + MongoDB (Mongoose) API |
| `apps/web` | React site (coming next) |
| `bruno` | Bruno collection for every endpoint (open this folder in Bruno) |
| `docker-compose.yml` | Local MongoDB |

## Run it on your PC (Windows)

Needs Node 20+ and Docker Desktop.

```powershell
cd "D:\Portfolio Projects\parda-studio"
npm install
copy apps\api\.env.example apps\api\.env      # then edit apps\api\.env
npm run db:up                                  # starts MongoDB in Docker
npm run seed                                   # creates the owner login from .env
npm run dev:api                                # API on http://localhost:5000
```

In `apps/api/.env` set:
- `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`: two different long random strings
  (`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`)
- `SEED_ADMIN_PASSWORD`: your admin password (8+ characters)

Check it works: open http://localhost:5000/api/health

## Test with Bruno

1. Bruno → Open Collection → `bruno` folder → environment **local**.
2. Set the secret `adminPassword` to the same value as `SEED_ADMIN_PASSWORD`.
3. Run `01-auth` top to bottom.

## Progress

| Bruno folder | Status |
|---|---|
| 01-auth | Built |
| 02-public … 08-settings | Next |

Automated tests: `npm test` (no database needed).
All names, phones and prices in seeds and Bruno are sample data.
