# Spendly progress

Last updated: 26 December 2026

| | |
|---|---|
| Current phase | 3. Backend foundation |
| Status | Phase 2 merged into `main`. Phase 3 design drafted, waiting for the owner's approval |
| Next task | Phase 3 plan, after the design is approved |

## Completed

- **Phase 1, planning:** research, first-release scope, money rules, architecture, brand direction and roadmap. The [design](superpowers/specs/2026-12-26-spendly-phase-1-design.md) was approved on 26 December 2026.
- **Phase 2, design system**, approved and merged on 26 December 2026 ([pull request 1](https://github.com/kishaunjith-S/Spendly/pull/1)):
  - Shared colours, spacing, text sizes and rupee formatting in `design/src`, with 42 tests, including contrast for every text pair.
  - The app icon, in navy.
  - A component kit for the web.
  - Screens for sign-in and setup, managing money, empty, offline and error states, the web app (clickable, with tested sample data) and the landing page.
  - The [design system guide](design-system.md) and the README.

## What Phase 2 shows

- A colour is changed in one place, `design/src/colors.js`. Tests check its contrast, the build turns it into CSS for the web, and the phone app will import the same file.
- Names describe purpose (`alert`, `textMuted`), so dark mode only swaps values.
- Checking at 360 pixels and 200% text finds problems screenshots miss: overlapping amounts, a heading running off screen, chart labels too wide.
- Amounts stay as text or whole paise, never floating point.

## Key decisions

- Spendly's main strength is the fastest expense logging.
- New entries use an offline queue on the phone. All balance rules live in the backend.
- Balance = dated opening balance + entries from that date onwards. Transfers are never spending.
- Brand direction is Tide, in navy and mint.
- The app icon is the mint S on a navy tile. The name beside it is live text until a wordmark file is made.
- The demo uses temporary guest accounts on the real backend.
- Spring Boot 4.2 replaces 3.5, which no longer gets free fixes.
- Build first, host later (owner, 26 December 2026). Phase 3 runs locally in Docker; hosting is chosen before testers join, by Phase 8 at the latest. Only free hosting will be considered.
- Mobile is built before the web app.
- From 26 December 2026, the mentor writes all the code and explains it. The owner reviews and approves designs.

## API contracts

None yet.

## Open questions

- The owner approved Phase 2 without doing the plan's separate review steps (as a new user, finding dead ends, and comparing with a fintech site). They can still do them before launch.

- Is the name Spendly free to use? Trademarks and store names are unchecked.
- Which free hosting? To be decided by Phase 8. Research from 26 December 2026, to recheck then, since free tiers change often:
  - **Google Cloud Run** (backend): runs in Mumbai or Singapore and sleeps when unused. Its free monthly allowance (180,000 vCPU-seconds, 360,000 GiB-seconds, 2 million requests) is plenty for a personal app. It wakes in seconds rather than a minute, but needs a billing account with a card, so set a budget alert.
  - **Render** (backend): free in Singapore, with 512 MB of memory and 0.1 CPU. It sleeps after 15 minutes, takes about a minute to wake, and Java may start slowly on so little CPU. No Indian region.
  - **Neon** (database): free Postgres in Singapore, with 1 GB of storage per project. It sleeps after 5 minutes unused and wakes in about a second. No Mumbai region found.
  - **Supabase** (database): free with 500 MB, but projects pause after a week of inactivity.
  - **Oracle Cloud Always Free:** an always-on server, but idle servers can be reclaimed, and we'd have to run updates, backups and HTTPS ourselves.
  - Ruled out as not free: Fly.io, Railway (after its trial), DigitalOcean, and Koyeb (reports say its free plan closed to new users).
  - The front-runners are Cloud Run or Render with Neon. Free plans usually lack the daily backups Phase 8 needs, so that phase must check this again.

## Technical debt and bugs

- No application code exists yet, only the design package.
- The kit page shows the original components but not the newer ones (picker, list row, choices, balance panel); they're shown in the screens instead.
- The logo has no wordmark file, because the Figtree font file hasn't been downloaded.

## Viewing the design pages

1. `npm run build -w design`
2. `python -m http.server 4173 --bind 127.0.0.1 --directory design`
3. Open `http://localhost:4173/kit/`, or `onboarding.html`, `manage.html`, `states.html`, `web-app.html` and `landing.html` under `http://localhost:4173/screens/`
