# Deploy Parda Studio (Vercel + Render + MongoDB Atlas)

All three have free plans. Total time: about 30 minutes.

| Part | Host | Folder | What it serves |
|---|---|---|---|
| Website + admin | Vercel | `client` | `https://<your-app>.vercel.app` |
| API | Render | `server` | `https://<your-api>.onrender.com/api/...` |
| Database | MongoDB Atlas (M0 free) | – | Data and uploaded photos |

How a request flows: the browser only talks to Vercel. `client/vercel.json` forwards `/api/*` and `/uploads/*`
to Render, so the login cookie stays on your own domain (no CORS or third-party cookie problems, works in Safari).

## 1. MongoDB Atlas

| Step | Where in Atlas | What to do |
|---|---|---|
| 1 | cloud.mongodb.com → Create | Free **M0** cluster. Region: Mumbai (closest to India) or near most visitors |
| 2 | Security → **Database Access** | Add a database user with a password of letters and numbers only (special characters must be URL-encoded: `@` → `%40`) |
| 3 | Security → **Network Access** | Add `0.0.0.0/0`. Render's free plan has no fixed IP |
| 4 | Database → **Connect → Drivers** | Copy the `mongodb+srv://…` string and put your password in it |

Put the string in `MONGO_URI`. You don't need to add a database name: the API uses `MONGO_DB_NAME` (`parda_studio`) when the string has none.

Test it from your PC before deploying:
```powershell
# in server/.env set MONGO_URI to the Atlas string, then:
npm run db:check
```
It prints the database, the ping time and how many documents each collection has. If it fails it says why, for example:

| Message | Fix |
|---|---|
| Atlas rejected the username or password | Use the **database user** from step 2, not your Atlas login |
| Atlas did not answer | Network Access must include `0.0.0.0/0`; check the cluster is not paused |
| The cluster address was not found | Copy the string again from Connect → Drivers |
| The password seems to contain "@" | URL-encode it or use letters and numbers only |

Fill the database once: `npm run seed:demo` (demo data) or `npm run seed` (your owner login + sample fabrics). With `DEMO_MODE=true` the API also fills an empty database by itself.

What the API does for Atlas:
- Retries the first connection 5 times with growing waits (Atlas can be slow to wake), then stops with a clear fix.
- Reconnects by itself if the connection drops, and logs it.
- Keeps at most 10 connections open (`MONGO_MAX_POOL`); the free cluster allows 500.
- Stores uploaded photos in the database (GridFS), so nothing is lost when Render restarts.
- `/api/health` pings the database. It answers 503 if the database is down, and the keep-awake pings stop Atlas pausing the free cluster for inactivity.
- Never prints the password in logs.

## 2. Render (API)

1. Push this repo to GitHub.
2. render.com → **New → Blueprint** → pick the repo. Render reads `render.yaml`.
3. When asked, fill in:
   - `MONGO_URI`: the Atlas string from step 1
   - `CORS_ORIGIN`: your Vercel URL (you can come back and set it after step 3)
   - `ANTHROPIC_API_KEY`: optional, for real AI replies
4. Deploy. Check `https://<your-api>.onrender.com/api/health` shows `"db":"connected"`.

With `DEMO_MODE=true` the API fills the empty database with the demo data on its first start
and resets it every `DEMO_RESET_HOURS` (6). Your own data is never involved: use a separate database for a real shop.

## 3. Vercel (website)

1. In `client/vercel.json`, replace `YOUR-RENDER-APP` (2 places) with your Render service name. Commit and push.
2. vercel.com → **Add New → Project** → import the repo.
3. **Root Directory: `client`**. Framework, install and build commands come from `vercel.json`.
4. Environment variable (optional): `VITE_DEMO=true` (default). Set `false` for a real shop to hide the demo strip.
5. Deploy, then put the Vercel URL into Render's `CORS_ORIGIN`.

## 4. Keep Render awake and Atlas active

The free plans have two limits:

| Service | Free-plan rule | Without help |
|---|---|---|
| Render web service | Sleeps after **15 minutes** with no incoming traffic; waking takes about a minute | The first visitor waits about 50–60 s |
| MongoDB Atlas free cluster | **Paused after 30 days** with no connections (email warning 7 days before) | The site can't read or write data until you resume it |

Several layers cover each one, so a single failure doesn't let the service sleep:

| Layer | Keeps Render awake | Keeps Atlas active | Where | Setup |
|---|---|---|---|---|
| Self-ping | Every ~10 min the API calls its own URL and the website's `/api` route. Both come back in as traffic | Each ping also pings the database | `server/src/lib/keepAlive.ts` | Automatic on Render. Set `FRONTEND_URL` for the second route |
| Open connection + heartbeat | – | Keeps one connection open, and writes a small heartbeat every 6 h | `keepAlive.ts`, `db/connect.ts` | Automatic |
| GitHub Actions | Pings every 10 min and wakes the API if it ever fell asleep | Writes a heartbeat **straight to Atlas** daily, even if Render is down | `.github/workflows/keep-alive.yml` | Repo variables `RENDER_URL`, `FRONTEND_URL`; secret `MONGO_URI` |
| Uptime monitor (recommended) | Pings every 5 min from outside GitHub, and emails you if the site is down | Through `/api/health` | uptimerobot.com or cron-job.org (free) | Add an HTTP monitor on `https://<your-api>.onrender.com/api/health` |

Check it any time: `https://<your-api>.onrender.com/api/health` shows the time of the last heartbeat from each source:
```json
{ "status": "ok", "db": "connected", "heartbeats": { "api": "…", "github-actions": "…" } }
```

**GitHub Actions setup** (repo → Settings → Secrets and variables → Actions)

| Type | Name | Value |
|---|---|---|
| Variable | `RENDER_URL` | `https://<your-api>.onrender.com` |
| Variable | `FRONTEND_URL` | `https://<your-app>.vercel.app` (optional) |
| Variable | `MONGO_DB_NAME` | `parda_studio` (optional) |
| Secret | `MONGO_URI` | your Atlas connection string |

Then Actions tab → "Keep Render awake and Atlas active" → **Run workflow** once to test. A weekly job keeps the schedule switched on, because GitHub turns off scheduled workflows in repos with no activity for 60 days.

Limits to know:
- Render gives **750 free hours a month** per workspace. One service awake all month uses about 744, so keep only **one** free web service awake.
- GitHub may run scheduled jobs late when busy. That's why the API pings itself and an uptime monitor is recommended.
- Pings use `/api/health`. Never use `/robots.txt`: Render answers it itself while the service sleeps, so it doesn't wake anything.

## 5. Check the demo

| Check | Expected |
|---|---|
| `https://<your-app>.vercel.app` | Home page with the dark "Portfolio demo" strip |
| `/admin/login` | "Try the demo" with Owner, Staff and Fitter buttons |
| Owner → Leads, Quotes, Visits, Orders, Fabrics | Sample customers, this week's visits, orders in every stage |
| Owner → Settings → My account → change password | Blocked with "can't be changed in the demo" |

## Environment variables (server)

| Name | Render value | Notes |
|---|---|---|
| `NODE_ENV` | `production` | |
| `MONGO_URI` | Atlas string | required, `mongodb+srv://…` |
| `MONGO_DB_NAME` | `parda_studio` | used when the string has no database name |
| `MONGO_MAX_POOL` | `10` | open connections |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | generated by Render | 32+ characters |
| `CORS_ORIGIN` | Vercel URL | comma-separate several |
| `TRUST_PROXY` | `2` | Vercel + Render, so rate limits see the visitor's IP |
| `STORAGE` | `mongo` | uploaded photos in MongoDB (Render's free disk is wiped on deploy) |
| `KEEP_ALIVE`, `KEEP_ALIVE_MINUTES` | `true`, `10` | self-ping |
| `FRONTEND_URL` | Vercel URL | second self-ping route |
| `DB_HEARTBEAT_HOURS` | `6` | database heartbeat for Atlas |
| `DEMO_MODE`, `DEMO_RESET_HOURS` | `true`, `6` | public demo |
| `ANTHROPIC_API_KEY` | optional | without it the AI uses built-in rules |

## Run the demo data locally

```powershell
npm run db:up
npm run seed:demo      # wipes shop data and loads the demo story; your owner login is kept
```
Demo logins work only with `DEMO_MODE=true` in `server/.env`.
