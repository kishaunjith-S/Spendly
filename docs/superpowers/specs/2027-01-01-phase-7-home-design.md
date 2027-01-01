# Phase 7: the live Home screen (short design)

Approved by the owner on 1 January 2027 ("Wait for Phase 8", then "Just build it, we can fix if we find anything later").

## Intent

Home becomes the screen in the mockups (`design/screens/parts.js` `home`, `states.html`): what you have, what you spent this month, and where it went, without scrolling. Roadmap "done when": the figures match hand-checked sample data.

## What Home shows

- **Navy top:** total balance (always today's, whatever month is picked; tapping it opens Accounts), the settings button, a month picker (‹ December 2026 ›) and "Spent ₹X".
- **Month picker:** starts on this month and never goes past it. It goes back as far as the first entry. Tapping the month name returns to this month.
- **Spent:** the month's expenses by local date. Transfers never count. Entries waiting to sync are already included.
- **Where it went:** the month's top five spending categories, with bars sized against the largest. Archived categories still show. "See all categories" lists every category for the month. Tapping a category opens History filtered to that category and month.
- **Recent:** the month's five newest entries. "See all" opens History for the month.
- **Empty month:** "No spending recorded this month" and, on this month only, "Add expense".
- **Offline:** the last summary seen is kept on the phone, like History.
- **Not in Phase 7:** the budget bar and "Set budget" banner (Phase 8, owner's choice), and income on Home (Insights, Phase 8).

## Approaches

- **Chosen: one summary request plus the existing list.** `GET /api/v1/transactions/summary?month=YYYY-MM` returns the month's spending, income, per-category spending and the first month with any entry. Recent reuses `GET /api/v1/transactions` with the month's dates and `size=5`. This is one small new query, and Recent agrees with History by construction.
- Adding up on the phone from History pages: needs every page of the month, which is slow and breaks the 50-a-page design.
- A separate Home module with its own tables: premature; each figure is a sum over existing rows (Phase 1, section 8: snapshots only if summing becomes slow).

## Rules kept

Money is BigDecimal and text in JSON, with paise BigInt on the phone. Everything is filtered by the authenticated user. Summary amounts are two-decimal strings. An invalid month gives a field error on `month`. A month after the current one is allowed by the server (time zones) but the phone never asks for one.

## Left to the builder

Component structure, the picker's exact look within the Tide system, and how the summary cache is keyed.
