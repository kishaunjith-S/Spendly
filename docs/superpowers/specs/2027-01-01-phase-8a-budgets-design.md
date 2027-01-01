# Phase 8a: budgets (short design)

Approved by the owner on 1 January 2027 ("Approve, build it"). Phase 8 is split into 8a budgets, 8b insights and export, and 8c production hosting with daily backups.

## What the person gets

- **One overall monthly budget and one per expense category.** Each applies from a chosen month onwards until changed. Earlier months keep their own amounts. The overall budget and category budgets don't have to add up (Phase 1, section 7).
- **Budgets tab** (`tide-screens.html` budgets, `states.html` "No budgets"):
  - "₹13,520 left of ₹35,000".
  - "You can spend about ₹965 a day until 31 December": money left ÷ days left including today, rounded half up to whole rupees. When over, "₹1,200 over" instead.
  - Each category with a budget, with its spending against it.
  - With no budgets: "Decide what’s enough" and "Set a budget".
  - Past months can be looked at, showing their own budgets.
- **Set a budget** (`manage.html` "Set a budget"):
  - "You spent ₹7,150 on food in November." as a guide, or "in total" for the overall budget.
  - A monthly limit, and "Starting from" (this month or a later one).
  - "This carries on each month until you change it. Earlier months keep their own budgets."
  - Save budget, and Remove budget when one is set.
- **Home:** with an overall budget, the mockup's bar:
  - "Spent ₹21,480 of ₹35,000", the used share with a marker for how much of the month has passed, "18 Dec, 58% of the month" and "₹13,520 left", or "₹1,200 over".
  - Without one, the banner "Set a monthly budget to see what’s left to spend." with "Set budget".
- **Categories list** in Settings says "₹8,000 budget" for categories that have one this month.
- **Offline:** waiting entries already count, as everywhere else. Setting a budget needs a connection, like other settings.

## Approaches

- **Chosen: rows that each start a month.** `budgets(user, category or none, start_month, amount or none)`. The budget for a month is the latest row at or before it. Setting or removing from a month replaces that budget's rows from that month on, so later changes never rewrite the past. "Remove" is a row with no amount.
- One row per budget with valid-from/valid-to ranges: the same facts, but edits must split ranges.
- A copy of every budget per month: simple reads, but it needs a job to create each new month, and "until changed" becomes many rows.

## API

- `GET /api/v1/budgets?month=2026-12` returns `{month, overall: {amount, startMonth} | null, categories: [{categoryId, amount, startMonth}]}`.
- `PUT /api/v1/budgets` takes `{categoryId | null, amount | null, startMonth: "2026-12"}`. A null amount removes the budget from that month on. The reply is the budget list for startMonth.
- The category must be one of the person's expense categories. Amounts are text, above zero, at most 9 digits and 2 decimals.

## Left to the builder

Screen structure and where the guide's last-month figure comes from (the existing monthly summary).
