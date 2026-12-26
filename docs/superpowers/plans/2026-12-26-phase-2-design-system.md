# Phase 2: Tide Design System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Coding steps marked **You** are done by the agent; design reviews marked **You** still need the project owner.

**Goal:** Turn the approved Tide direction into tested shared values, a component kit and approved mockups for every remaining first-release screen.

**Architecture:** One small package, `@spendly/design`, holds colours, sizes and money formatting as plain JavaScript. It generates CSS variables for browsers, and the phone app will import the same values in Phase 4. The component kit and screens are plain HTML pages that use only those variables, so they are cheap to change before any app exists.

**Tech Stack:** Node 24, JavaScript modules, Node's built-in test runner, HTML and CSS. No third-party dependencies.

**Spec:** [Spendly Phase 1 design](../specs/2026-12-26-spendly-phase-1-design.md), mainly section 11. Approved mockups: `docs/design/tide-screens.html`.

## How we work through this

**Changed on 26 December 2026 at the owner's request:** the mentor writes all the code and explains it. Coding steps marked **You** below are now the mentor's. The owner still reviews and approves designs.

| Task | Who leads | What you learn |
|---|---|---|
| 1. Colours | You | Design tokens, test-first work, contrast |
| 2. Sizes and CSS output | You | Generating code from one source |
| 3. Rupee formatting | You | Why money is never a decimal number |
| 4. Logo and app icon | Mentor | Android adaptive icons |
| 5. Component kit | Shared | Building reusable components |
| 6–8. App screens | Mentor draws, you review | Flows, forms, empty and error states |
| 9. Web app and landing page | Mentor draws, you review | Responsive layout |
| 10. Final review | Shared | Judging a design critically |

## Global Constraints

- Text contrast is at least 4.5:1, and control borders at least 3:1, in light and dark.
- Touch targets are at least 44 by 44.
- Mint `#7FE3BF` is never used for text on white. Alert colour is only for over budget, errors and Delete.
- Colour never carries meaning alone.
- Typeface is Figtree with a system fallback, and tabular figures for amounts.
- Money enters as text such as `"250.00"`. Never convert it to a JavaScript number.
- Indian grouping: `₹1,25,000`.
- Copy is plain, calm and in sentence case, and never blames the user for spending.
- Figures in mockups are fictional and add up.
- Navigation order is Home, History, Add, Budgets, Insights.
- Nothing is pushed to GitHub without the owner's approval.

## Review Focus

1. **Very large, negative or malformed amounts:** formatted exactly or rejected, never silently wrong (Task 3).
2. **Long merchant names beside large amounts:** the name shortens and the amount never does (Task 5).
3. **Text at 200%:** nothing overlaps or disappears (Tasks 5 and 10).
4. **No budget, or over budget:** Home and Budgets still make sense (Task 8).
5. **Offline entries that fail:** the user can see, fix or delete them (Task 8).

## Files

```
package.json                     workspace list
design/
  package.json                   @spendly/design
  src/colors.js                  light and dark colours
  src/contrast.js                contrast calculation
  src/scale.js                   spacing, type, radius, motion
  src/css.js                     turns values into CSS variables
  src/money.js                   rupee formatting
  src/index.js                   public exports
  scripts/build-css.js           writes dist/tokens.css
  test/*.test.js                 one test file per source file
  logo/*.svg                     icon files
  kit/kit.css, kit/index.html    component kit
  screens/*.html                 screen mockups
docs/design-system.md            rules for using it all
```

`design/dist/` is generated and ignored by Git.

---

### Task 1: Colours with a contrast check

**Concept first:** a design token is a named value, like a constant in Python. Screens ask for `textMuted`, not `#5D6884`, so dark mode only swaps the values behind the names.

**Files:** create `package.json`, `design/package.json`, `design/src/colors.js`, `design/src/contrast.js`, `design/test/colors.test.js`.

**Interfaces:**
- Produces: `contrastRatio(hexA: string, hexB: string): number` and `colors: { light: Theme, dark: Theme }`, where each `Theme` has the 15 names below.

| Name | Light | Dark | Used for |
|---|---|---|---|
| `bg` | `#FFFFFF` | `#0A1226` | Screen background |
| `surface` | `#EEF1F8` | `#18244A` | Chips, inputs, icon tiles |
| `raised` | `#FFFFFF` | `#141F3D` | Sheets and dialogs (added in Task 5) |
| `canvas` | `#E7EBF4` | `#0A1226` | Web page background |
| `hero` | `#0E1B3D` | `#141F3D` | Home header |
| `text` | `#0E1B3D` | `#EEF2FB` | Main text |
| `textMuted` | `#5D6884` | `#9AA8C9` | Secondary text |
| `onHero` | `#FFFFFF` | `#FFFFFF` | Text on the header |
| `onHeroMuted` | `#AAB6D6` | `#AAB6D6` | Secondary text on the header |
| `action` | `#7FE3BF` | `#7FE3BF` | Main buttons, current month |
| `onAction` | `#0E1B3D` | `#0E1B3D` | Text on main buttons |
| `positive` | `#0A7352` | `#7FE3BF` | Income |
| `alert` | `#B83A24` | `#FF9D89` | Over budget, errors, Delete |
| `chart` | `#0E1B3D` | `#8FA3D6` | Bars |
| `control` | `#7A859F` | `#6B7BA6` | Input borders |

- [x] **Step 1 (Mentor): Set up the package.** Root `package.json` is private with `"workspaces": ["design"]`. `design/package.json` has name `@spendly/design`, `"private": true`, `"type": "module"`, `"exports": "./src/index.js"`, and scripts `"test": "node --test"` and `"build": "node scripts/build-css.js"`. Add `node_modules/` and `design/dist/` to `.gitignore`.

- [x] **Step 2 (You): Write the failing tests** in `design/test/colors.test.js`.

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { contrastRatio } from '../src/contrast.js';
import { colors } from '../src/colors.js';

test('black on white is 21 to 1, in either order', () => {
  assert.equal(contrastRatio('#000000', '#FFFFFF').toFixed(2), '21.00');
  assert.equal(contrastRatio('#FFFFFF', '#000000').toFixed(2), '21.00');
});

test('mint on white is too weak for text', () => {
  assert.equal(contrastRatio('#7FE3BF', '#FFFFFF').toFixed(2), '1.54');
});

for (const [name, theme] of Object.entries(colors)) {
  test(`${name}: text is readable on every surface`, () => {
    for (const text of ['text', 'textMuted', 'positive', 'alert'])
      for (const back of ['bg', 'surface', 'raised', 'canvas'])
        assert.ok(contrastRatio(theme[text], theme[back]) >= 4.5, `${text} on ${back}`);
    assert.ok(contrastRatio(theme.onHero, theme.hero) >= 4.5);
    assert.ok(contrastRatio(theme.onHeroMuted, theme.hero) >= 4.5);
    assert.ok(contrastRatio(theme.onAction, theme.action) >= 4.5);
  });

  test(`${name}: bars and input borders are visible`, () => {
    assert.ok(contrastRatio(theme.chart, theme.bg) >= 3);
    assert.ok(contrastRatio(theme.control, theme.bg) >= 3);
    assert.ok(contrastRatio(theme.control, theme.surface) >= 3);
    assert.ok(contrastRatio(theme.control, theme.raised) >= 3);
  });
}

test('light and dark define the same names', () => {
  assert.deepEqual(Object.keys(colors.light).sort(), Object.keys(colors.dark).sort());
});
```

- [x] **Step 3 (You): Run them.** `npm test -w design`. Expected: FAIL with `ERR_MODULE_NOT_FOUND`.

- [x] **Step 4 (You): Implement `contrastRatio` and `colors`.** The formula, from the web accessibility guidelines:
  - Convert each of red, green and blue to `v` from 0 to 1.
  - If `v <= 0.04045`, use `v / 12.92`. Otherwise use `((v + 0.055) / 1.055) ** 2.4`.
  - Luminance = `0.2126 × red + 0.7152 × green + 0.0722 × blue`.
  - Ratio = `(lighter + 0.05) / (darker + 0.05)`.

- [x] **Step 5 (You): Run the tests again.** Expected: 7 pass, 0 fail.

- [x] **Step 6: Review together, then commit:** `feat: add Tide colours with contrast checks`

### Task 2: Sizes and CSS variables

**Concept first:** the phone reads JavaScript objects, while browsers read CSS. We write the values once and generate the CSS, so the two can't drift apart.

**Files:** create `design/src/scale.js`, `design/src/css.js`, `design/scripts/build-css.js`, `design/test/css.test.js`.

**Interfaces:**
- Consumes: `colors` from Task 1.
- Produces: `space`, `radius`, `type`, `motion`, `toCss(): string`, and the generated `design/dist/tokens.css`.

Values, in pixels unless noted:

- `space`: `xs 4`, `sm 8`, `md 12`, `lg 16`, `xl 24`, `xxl 32`, `xxxl 48`
- `radius`: `sm 8`, `md 12`, `lg 16`, `sheet 24`, `pill 999`
- `type` as `[size, line height, weight]`: `label [12, 16, 500]`, `small [13, 18, 500]`, `body [15, 22, 400]`, `strong [15, 22, 600]`, `title [23, 28, 600]`, `figure [40, 44, 600]`, `entry [56, 60, 600]`
- `motion` in milliseconds: `quick 120`, `standard 220`

In CSS, text sizes are written in `rem` (pixels ÷ 16) so they follow the reader's text size setting.

The interface is flat. Only sheets and dialogs get a shadow: `0 -8px 32px rgb(10 18 38 / 0.18)`, as `--shadow-sheet`.

- [x] **Step 1 (You): Write the failing tests.**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { toCss } from '../src/css.js';

const css = toCss();

test('names become kebab-case variables', () => {
  assert.match(css, /--color-text-muted: #5D6884;/);
  assert.match(css, /--space-lg: 16px;/);
  assert.match(css, /--radius-pill: 999px;/);
  assert.match(css, /--motion-quick: 120ms;/);
  assert.match(css, /--type-title: 600 1\.4375rem\/1\.75rem var\(--font\);/);
});

test('dark follows the device unless the page chooses a theme', () => {
  assert.match(css, /@media \(prefers-color-scheme: dark\)/);
  assert.match(css, /:root:not\(\[data-theme="light"\]\)/);
  assert.match(css, /:root\[data-theme="dark"\]/);
  assert.equal(css.match(/--color-text-muted: #9AA8C9;/g).length, 2);
});
```

- [x] **Step 2 (You): Run them.** `npm test -w design`. Expected: the new file fails, and Task 1 still passes.

- [x] **Step 3 (You): Implement `scale.js` and `toCss()`.** Light values go in `:root`. Dark colours appear twice, once for each selector in the test. `--font` is `Figtree, system-ui, sans-serif`.

- [x] **Step 4 (You): Write `build-css.js`.** It creates `design/dist/` if needed and writes `toCss()` to `tokens.css`, using paths based on `import.meta.url` so it works from any folder.

- [x] **Step 5 (You): Verify.** `npm test -w design` passes, and `npm run build -w design` creates `design/dist/tokens.css`.

- [x] **Step 6: Review together, then commit:** `feat: generate CSS variables from design values`

### Task 3: Rupee formatting

**Concept first:** in Python, `0.1 + 0.2` gives `0.30000000000000004`, and JavaScript behaves the same way. Python offers `Decimal` and Java offers `BigDecimal`. JavaScript has no built-in equivalent, so we treat the amount as text throughout.

**Files:** create `design/src/money.js`, `design/src/index.js`, `design/test/money.test.js`.

**Interfaces:**
- Produces: `formatRupees(amount: string, options?: { showPlus?: boolean }): string`. `index.js` exports everything from `colors`, `contrast`, `scale`, `css` and `money`.

Rules: accept an optional `-`, digits, and up to two decimal places. Hide `.00`; otherwise always show two decimal places. Use the true minus sign `−`, placed before `₹`. Throw a `TypeError` for anything else, without including the amount in the message.

- [x] **Step 1 (You): Write the failing tests.**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { formatRupees } from '../src/index.js';

const cases = [
  ['0.00', '₹0'], ['-0.00', '₹0'], ['40', '₹40'], ['999.00', '₹999'],
  ['1000.00', '₹1,000'], ['84250.00', '₹84,250'], ['125000.00', '₹1,25,000'],
  ['10000000.00', '₹1,00,00,000'], ['250.5', '₹250.50'], ['0.05', '₹0.05'],
  ['-6000.00', '−₹6,000'], ['007.00', '₹7'],
  ['99999999999999999.99', '₹99,99,99,99,99,99,99,999.99'],
];
for (const [input, expected] of cases)
  test(`${input} becomes ${expected}`, () => assert.equal(formatRupees(input), expected));

test('income can show a plus, but zero never does', () => {
  assert.equal(formatRupees('62000.00', { showPlus: true }), '+₹62,000');
  assert.equal(formatRupees('0.00', { showPlus: true }), '₹0');
});

for (const bad of [250, null, undefined, '', '1,000', '1.234', 'abc', '1e5', ' 5', '.5', '5.'])
  test(`rejects ${JSON.stringify(bad)}`, () => assert.throws(() => formatRupees(bad), TypeError));
```

- [x] **Step 2 (You): Run them and see them fail.**

- [x] **Step 3 (You): Implement `formatRupees`.** Check the text with one regular expression, remove leading zeros, keep the last three digits together, then group the rest in twos. Don't use `Number`, `parseFloat` or `Intl.NumberFormat`.

- [x] **Step 4 (You): Run all tests.** Expected: all pass. The 17-digit case proves no precision was lost.

- [x] **Step 5: Review together, then commit:** `feat: add exact rupee formatting`

### Task 4: Logo and app icon

**Files:** create `design/logo/icon.svg`, `icon-foreground.svg`, `icon-monochrome.svg`, `wordmark.svg` and `preview.html`.

**Interfaces:**
- Produces: vector sources that Phase 4 exports to PNG.

- [x] **Step 1 (Mentor): Draw the files.**
  - `icon.svg`: 1024 square, full navy background with no rounded corners, because stores and phones apply their own shape.
  - `icon-foreground.svg`: 108 square and transparent, with the S inside the central 66-unit circle, so no Android icon shape cuts it.
  - `icon-monochrome.svg`: the same S in one colour, for Android themed icons.
  - `wordmark.svg`: the icon beside "Spendly", with the letters converted to outlines if a suitable tool is available. Otherwise the wordmark stays as live Figtree text in HTML, and the file is omitted.
- [x] **Step 2 (Mentor): Build the preview.** It shows the icon at 192, 48 and 24 pixels, in circle, rounded-square and squircle shapes, on light and dark backgrounds.
- [x] **Step 3 (You): Judge it.** At 24 pixels, is it still clearly an S? Does it stand out beside the other finance apps on your phone? Is it too close to any logo you recognise?
- [x] **Step 4: Commit after approval:** `feat: add Spendly icon`

### Task 5: Component kit

**Files:** create `design/kit/kit.css`, `design/kit/index.html`, `design/test/kit.test.js`.

**Interfaces:**
- Consumes: `design/dist/tokens.css`.
- Produces: these CSS classes, used by every later screen:

| Component | Classes | States shown |
|---|---|---|
| Button | `.btn`, `.btn-primary`, `.btn-quiet`, `.btn-danger` | Normal, focus, disabled, busy |
| Input | `.field`, `.field-error` | Empty, filled, focus, error, disabled |
| Chip and switcher | `.chip`, `.segmented` | Normal, selected |
| Transaction row | `.tx`, `.tx-name`, `.tx-amount` | Expense, income, transfer, waiting, needs attention |
| Category tile | `.cat` | Normal, pressed |
| Budget bar | `.budget` | Under, 80%, fully used, over |
| Chart | `.bars`, `.columns` | Normal, current month, no data |
| Sheet and dialog | `.sheet`, `.dialog` | Open |
| Message | `.toast`, `.banner`, `.empty`, `.skeleton` | Undo, offline, error, loading |
| Navigation | `.tabs`, `.sidebar` | Current page |

- [x] **Step 1 (You): Write the failing test.** It keeps every colour in one place.

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const css = await readFile(new URL('../kit/kit.css', import.meta.url), 'utf8');

test('the kit has no hard-coded colours', () => {
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
});

test('amounts never shrink or wrap', () => {
  const rule = css.match(/\.tx-amount\s*\{[^}]*\}/)[0];
  assert.match(rule, /flex-shrink:\s*0/);
  assert.match(rule, /white-space:\s*nowrap/);
  assert.match(rule, /font-variant-numeric:\s*tabular-nums/);
});

test('motion is reduced when the user asks', () => {
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
});
```

- [x] **Step 2 (You): Build the button and transaction row.** These two teach most of the pattern: states, spacing, and what gives way when space runs out.
- [x] **Step 3 (Mentor): Build the remaining components** in the same style, explaining each new CSS idea.
- [x] **Step 4: Check in the browser** in light and dark:
  - Keyboard focus is visible on every control, and controls are at least 44 by 44.
  - A 60-character merchant beside `₹99,99,99,999.99` shortens the name and shows the whole amount at 360 pixels wide.
  - Text enlarged to 200% doesn't overlap.
  - Over budget is clear in greyscale, because it also says "₹50 over".
- [x] **Step 5: Run all tests, then commit:** `feat: add Tide component kit`

### Task 6: Sign-in and first-time setup screens

**Files:** create `design/screens/onboarding.html`.

- [ ] **Step 1 (Mentor): Draw** in light, with sign-in also in dark: welcome, register, log in, forgot password, reset link sent, new password, verification reminder, and starting balances.
- [ ] **Step 2: Check the content.**
  - Register asks only for name, email and password.
  - Failed login says "That email and password don't match." It never reveals whether the email exists.
  - Reset says "If that email has an account, we've sent a link."
  - Starting balances ask for bank and cash, with a clear "Skip for now".
- [ ] **Step 3 (You): Review** by walking through as a new user. Note any point where you'd hesitate.
- [ ] **Step 4: Commit after approval:** `docs: add sign-in and setup screens`

### Task 7: Money management screens

**Files:** create `design/screens/manage.html`.

- [ ] **Step 1 (Mentor): Draw:** quick add with "More" open, edit transaction, move money, pay card bill, add and edit account, category list, edit category with icon and colour, set a budget, history filters, CSV export, settings, and delete account. Quick add, move money and settings also get dark versions.
- [ ] **Step 2: Check the content.**
  - "More" shows merchant, description, payment method, notes, and date and time.
  - Move money shows both resulting balances before saving. Paying a card bill is the same form with the card already chosen.
  - A backdated expense explains itself: "This is from before your starting balance, so today's balance won't change."
  - Archiving is offered only at a zero balance, with the reason shown otherwise.
  - Delete account lists what is removed, offers CSV export first, and asks for the password.
  - Export offers this month, a custom range, and the financial year from April to March.
- [ ] **Step 3 (You): Review** by describing each tap needed to move ₹2,000 from Savings to Cash.
- [ ] **Step 4: Commit after approval:** `docs: add money management screens`

### Task 8: Empty, loading, offline and error states

**Files:** create `design/screens/states.html`.

- [ ] **Step 1 (Mentor): Draw:**
  - Home for a new user, with no budget, over budget, loading, and offline.
  - History when empty, with no search results, and with an entry that needs attention.
  - Budgets with none set, and Insights without enough data.
  - The fix sheet for a rejected entry, and the logout warning with entries waiting.
- [ ] **Step 2: Check the content.**
  - New Home invites the first expense and shows no empty charts.
  - No budget shows total spending and "Set a monthly budget".
  - Over budget shows the amount over, not a negative daily amount.
  - A rejected entry says what is wrong and offers "Fix" and "Delete".
  - Logout says how many entries haven't synced.
  - Every error says what happened and what to do next.
- [ ] **Step 3 (You): Review** by finding any state that leaves the user stuck.
- [ ] **Step 4: Commit after approval:** `docs: add empty, offline and error states`

### Task 9: Web app and landing page

**Files:** create `design/screens/web-app.html` and `design/screens/landing.html`.

- [ ] **Step 1 (Mentor): Draw the web app** at 1280 and 375 pixels: Home, History with a filter panel and table, Budgets, Insights, Accounts, and quick add as a dialog. Wide screens use a sidebar. Demo mode shows a fixed "Sample data" label and a "Reset demo" button.
- [ ] **Step 2 (Mentor): Draw the full landing page:** opening section, how quick add works, analytics preview, privacy, FAQ, download, and footer. It uses Spendly's own screens. It makes no claims about users, ratings, awards or features outside the first release, and the download section says "Coming to Google Play" until that changes.
- [ ] **Step 3: Check** there is no sideways scrolling at 375 pixels, and that every privacy statement matches section 9 of the design.
- [ ] **Step 4 (You): Review** against one fintech site you admire. Name one thing it does better.
- [ ] **Step 5: Commit after approval:** `docs: add web app and landing page designs`

### Task 10: Final review and documentation

**Files:** create `docs/design-system.md` and `README.md`; modify `docs/progress.md`.

- [ ] **Step 1: Run a design review** of every screen together in light and dark, checking spacing, wording, names, matching sample figures and 200% text.
- [ ] **Step 2: Fix what it finds,** then rerun `npm test -w design`.
- [ ] **Step 3 (You): Write `docs/design-system.md`:** when to use each colour, type size and component, with one good and one bad example each for mint and alert. Explaining it in your own words shows what has sunk in.
- [ ] **Step 4 (Mentor): Write `README.md`:** what Spendly is, its real current status, how to run the design tests, and links to the documents.
- [ ] **Step 5: Update `docs/progress.md`** with what we built, what you learned, open issues and the next task.
- [ ] **Step 6: Commit:** `docs: complete Phase 2 design system`

**Phase 2 is done when** all tests pass, every first-release screen is approved in light, each core screen is approved in dark, and you can explain how one colour change reaches both phone and web.
