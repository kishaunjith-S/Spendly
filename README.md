# Spendly

**Know your money. Own your spending.**

Spendly is a personal finance app for people in India. Its main strength is recording an expense in about three taps: type the amount, tap a category, done, even without a connection. It shows what's left of the month's budget, where the money went, and balances across bank accounts, cash, wallets and cards.

The phone app (Android first) is the main product. A web app and a public demo with sample data will use the same backend.

## Status

Spendly is being built. **There is no app to download yet.** The phone app runs in Expo Go during development and the backend runs on your own computer, and you can create an account, log in and set up your bank, cash and card accounts, but there are no expenses yet.

| Phase | What | Status |
|---|---|---|
| 1 | Planning: scope, money rules, architecture, brand | Done |
| 2 | Design system and screens | Done |
| 3 | Backend foundation | Done |
| 4 | Mobile app foundation | Done |
| 5 | Sign-in and accounts | Sign-in done; accounts built, being checked |

[docs/progress.md](docs/progress.md) has the details, decisions and open questions.

## Technology

- **Phone:** Expo (React Native), with an offline queue in SQLite
- **Web:** React, Vite, TanStack Query
- **Backend:** Java 21, Spring Boot 4.2, PostgreSQL, Flyway
- **Money:** amounts are text in the apps and `NUMERIC(19,2)` / `BigDecimal` on the server, never floating point

## Running the backend

You need Docker. Copy the example settings, then in `.env` change `DATABASE_PASSWORD` and `JWT_SECRET` to long random values (the file shows how to make one). `.env` is never committed.

```powershell
Copy-Item .env.example .env
```

If PostgreSQL is already installed on your computer, it is probably using port 5432. In `.env`, set `DATABASE_HOST_PORT=5433` and change `DATABASE_URL` to use 5433 too.

```powershell
docker compose up --build
```

Then open http://localhost:8080/api/v1/health, which should show `{"status":"UP"}`. Emails the backend sends, such as sign-in codes, never leave your computer: read them at http://localhost:8025 (Mailpit). With `API_DOCS_ENABLED=true` in `.env`, the API documentation is at http://localhost:8080/api/docs.

To run the backend tests (Java 21 and Docker needed):

```powershell
cd backend; .\mvnw.cmd verify
```

To check that it runs within 512 MB, as on a small free hosting plan, run `scripts/check-memory.sh` from Git Bash.

## Running the app on your phone

You need Node 24, Docker, an Android phone with **Expo Go** from the Play Store, and the phone on the same Wi-Fi as your computer.

1. In `.env`, set `BACKEND_BIND=0.0.0.0` so the phone can reach the backend. Only do this on a trusted home network. Then start the backend:

   ```powershell
   docker compose up --build
   ```

   If Windows asks whether Docker may accept connections on private networks, allow it.

2. Start the app:

   ```powershell
   npm install
   ```

   ```powershell
   npm start -w mobile
   ```

3. Scan the QR code with Expo Go and create an account. The 6-digit code to confirm your email is in Mailpit, at http://localhost:8025 on your computer. Settings, from the profile button on Home, should say "Connected to Spendly".

The app finds your computer's address from Expo. To use another backend, set `EXPO_PUBLIC_API_URL` before starting, such as `http://192.168.1.20:8080`.

To run the app's tests:

```powershell
npm test -w mobile
```

## Looking at the designs

You need Node 24 and Python 3.

```powershell
npm install
```

```powershell
npm test -w design
```

```powershell
npm run build -w design
```

```powershell
python -m http.server 4173 --bind 127.0.0.1 --directory design
```

Then open:

- http://localhost:4173/kit/ for every component
- http://localhost:4173/screens/onboarding.html for sign-in and setup
- http://localhost:4173/screens/manage.html for transfers, accounts, categories, budgets and settings
- http://localhost:4173/screens/states.html for empty, offline and error screens
- http://localhost:4173/screens/web-app.html for the clickable web app, with sample data
- http://localhost:4173/screens/landing.html for the public website

## Documents

- [Phase 1 design](docs/superpowers/specs/2026-12-26-spendly-phase-1-design.md): what the first release does and why
- [Design system](docs/design-system.md): when to use each colour, text style and component
- [Phase 2 plan](docs/superpowers/plans/2026-12-26-phase-2-design-system.md)
- [Phase 4 design](docs/superpowers/specs/2026-12-26-phase-4-mobile-foundation-design.md): the phone app's foundation
- [Phase 3 design](docs/superpowers/specs/2026-12-26-phase-3-backend-foundation-design.md) and [plan](docs/superpowers/plans/2026-12-26-phase-3-backend-foundation.md): how the backend starts, handles errors and stays locked down
- [Progress](docs/progress.md)

## Privacy

Spendly never asks for bank passwords, UPI PINs or card numbers, and doesn't connect to bank accounts. Financial data isn't sent to AI or analytics services.
