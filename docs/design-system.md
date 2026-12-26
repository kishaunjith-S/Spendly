# Spendly design system

Tide is Spendly's look: calm navy, mint for money and actions, and plenty of space. This guide says when to use each part. The values live in code, so this page never repeats a hex code that could drift out of date.

| What | Where |
|---|---|
| Colours | [design/src/colors.js](../design/src/colors.js) |
| Spacing, corners, text sizes, motion | [design/src/scale.js](../design/src/scale.js) |
| Rupee formatting | [design/src/money.js](../design/src/money.js) |
| Web components | [design/kit/kit.css](../design/kit/kit.css), shown in the [component kit](../design/kit/index.html) |
| Screens | [design/screens](../design/screens/) |

## How one change reaches every screen

1. A colour such as `alert` is defined once in `colors.js`, with a light value and a dark value.
2. The tests check every pair used for text still has a contrast ratio of at least 4.5:1, and every control border at least 3:1.
3. `npm run build -w design` turns the values into CSS variables such as `--color-alert` in `design/dist/tokens.css`. The web app uses those variables.
4. The phone app will import the same `colors.js` directly (Phase 4), so both apps change together.

Components never contain a colour of their own; a test fails if `kit.css` has one. To change how Spendly looks, change `colors.js`, not a component.

## Colours

Names say what a colour is for, not what it looks like, so dark mode only swaps the values.

| Name | Use it for | Never use it for |
|---|---|---|
| `bg` | The page | |
| `surface` | Chips, quiet buttons, inputs' surroundings, tinted sections | Text |
| `raised` | Sheets and dialogs, so they stand out in dark mode | The page |
| `hero` / `onHero` | The balance panel and the landing page's dark sections | Large areas of ordinary pages |
| `text` | All main text, and the chosen chip | |
| `textMuted` | Dates, notes, helper text, labels of secondary figures | The only text in a button |
| `action` (mint) | Main buttons, the Add button, budget progress, the current month | Text on a light background (contrast 1.54:1) |
| `onAction` | Text and icons on mint | |
| `positive` | Income amounts | Decoration |
| `alert` | Over budget, errors, Delete | Warnings that aren't problems, or decoration |
| `chart` | Bars and progress that aren't mint or alert | Text |
| `control` | Input and picker borders | Text |

Category colours (`categoryColors`) are for the dot a person picks for a category. Each is tested to be visible on every surface in both themes.

### Mint

- **Good:** the "Save expense" button, with navy text on mint. Contrast is 10.98:1, and mint means "do this".
- **Bad:** "₹13,520 left" written in mint on white. At 1.54:1 many people can't read it. Write it in `text` and let the mint progress bar carry the colour.

### Alert

- **Good:** "₹50 over" under the Shopping budget, with a red bar. It's a real problem, and the words say it without relying on colour.
- **Bad:** a red "Food is up 18%" in Insights. Spending more isn't an error. Red there would scold, and the brief asks for calm, blame-free language.

Colour never carries meaning alone. Over budget has words, an entry that needs attention has an icon and text, and the chosen chip changes shape and colour.

## Text

Figtree, with tabular figures for every amount so digits line up in columns. Sizes are in `rem`, so they grow with the reader's text size setting.

| Style | Size | Use |
|---|---|---|
| `entry` | 56 | The amount being typed in quick add |
| `figure` | 40 | Balances and page headings |
| `title` | 23 | Screen titles, sheet and dialog headings |
| `strong` | 15, semibold | Names, amounts in lists, buttons |
| `body` | 15 | Everything else |
| `small` | 13 | Field labels, helper text, notes in lists |
| `label` | 12 | Tab names, category tiles, chart labels |

Big figures cap their size by screen width as well, such as `min(2.5rem, 13vw)`, so a balance never runs off a small phone at 200% text.

## Spacing and shape

Spacing steps are 4, 8, 12, 16, 24, 32 and 48. Use the closest step rather than a new number. Corners are 8 for small parts, 12 for buttons and inputs, 16 for tiles, and 24 for sheets, dialogs and panels.

Everything a finger can press is at least 44 by 44. Buttons and inputs are 48 high.

## Components

| Component | Use it when | Notes |
|---|---|---|
| Primary button | The one main action on a screen | Only one per screen or sheet |
| Quiet button | Other actions, such as Cancel or Export first | |
| Danger button | Delete | Quiet background, alert text; disabled until the person has confirmed |
| Link button | Small extra actions, such as Skip for now | Underlined |
| Field | Typing text or an amount | Label above, help or error below, joined with `aria-describedby` |
| Picker | Choosing from a list (category, account, date) | Looks like a field, opens a list |
| Password field | Any password | Always has Show |
| Chips | Filters and short choices | The chosen one is navy |
| Segmented switch | Two or three views of the same thing, such as Expense and Income | |
| Transaction row | Any list of money movements | The amount never shrinks or wraps; it moves to its own line at large text sizes |
| Category tiles | Quick add | Tapping saves |
| Budget bar | A limit and what's used | Over budget turns alert and says "₹50 over" |
| Banner | A message about the whole screen | `banner-error` only for problems |
| Toast | Confirming an action, with Undo | Disappears by itself |
| Sheet | A short task on a phone, such as fixing an entry | Raised colour, handle at the top |
| Dialog | The same on the web | |
| Empty state | A screen with nothing to show | Says what will appear and offers one action |
| Skeleton | Loading | Same layout as the real screen, so nothing jumps |

## Words

- Sentence case everywhere: "Add expense", not "Add Expense".
- Plain and calm. No blame about spending, and no exclamation marks.
- Every error says what happened and what to do next: "Enter an amount above ₹0, such as 250 or 99.50."
- Amounts use Indian grouping, such as ₹1,25,000, and a real minus sign: −₹6,000.
- Never invent an insight. If there isn't enough data, say so.
- Sign-in messages never reveal whether an email is registered.

## Checking a new screen

- It works in light and dark.
- At 360 pixels wide and 200% text, nothing scrolls sideways, overlaps or gets cut off.
- Every input has a label, and every icon-only button has a name.
- Sample figures add up. The web app design calculates its totals from [sample-data.js](../design/screens/sample-data.js), and a test checks them.
