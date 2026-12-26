# Spendly progress

Last updated: 26 December 2026

| | |
|---|---|
| Current phase | 2. Design system |
| Status | Phase 2 approved by the owner on 26 December 2026; not yet merged into `main` |
| Next task | Phase 3 plan: backend foundation, starting with a hosting comparison (after approval) |

## Completed

- **Phase 1, planning:** research, first-release scope, money rules, architecture, brand direction and roadmap. The [design](superpowers/specs/2026-12-26-spendly-phase-1-design.md) was approved on 26 December 2026.
- **Phase 2, design system**, approved on 26 December 2026 (branch `phase-2-design-system`, not merged yet):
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
- Mobile is built before the web app.
- From 26 December 2026, the mentor writes all the code and explains it. The owner reviews and approves designs.

## API contracts

None yet.

## Open questions

- The owner approved Phase 2 without doing the plan's separate review steps (as a new user, finding dead ends, and comparing with a fintech site). They can still do them before launch.

- Is the name Spendly free to use? Trademarks and store names are unchecked.
- Which hosting? To be compared at the start of Phase 3.

## Technical debt and bugs

- No application code exists yet, only the design package.
- The kit page shows the original components but not the newer ones (picker, list row, choices, balance panel); they're shown in the screens instead.
- The logo has no wordmark file, because the Figtree font file hasn't been downloaded.

## Viewing the design pages

1. `npm run build -w design`
2. `python -m http.server 4173 --bind 127.0.0.1 --directory design`
3. Open `http://localhost:4173/kit/`, or `onboarding.html`, `manage.html`, `states.html`, `web-app.html` and `landing.html` under `http://localhost:4173/screens/`
