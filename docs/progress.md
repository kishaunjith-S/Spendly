# Spendly progress

Last updated: 26 December 2026

| | |
|---|---|
| Current phase | 2. Design system |
| Status | Tasks 1–6 of 10 complete; Task 7 drawn, awaiting the owner's review |
| Next task | Phase 2, Task 8: Empty, loading, offline and error states |

## Completed

- **Phase 1, planning:** research, first-release scope, money rules, architecture, brand direction and roadmap. The [design](superpowers/specs/2026-12-26-spendly-phase-1-design.md) was approved on 26 December 2026.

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

- Is the name Spendly free to use? Trademarks and store names are unchecked.
- Which hosting? To be compared at the start of Phase 3.

## Technical debt and bugs

No known bugs. No application code exists yet, only the design package.

## Viewing the design pages

1. `npm run build -w design`
2. `python -m http.server 4173 --bind 127.0.0.1 --directory design`
3. Open `http://localhost:4173/kit/`, or `onboarding.html` and `manage.html` under `http://localhost:4173/screens/`
