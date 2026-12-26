# Spendly: Phase 4 design, mobile foundation

Status: approved by the owner on 26 December 2026
Date: 26 December 2026
Builds on: [Phase 1 design](2026-12-26-spendly-phase-1-design.md) (sections 6, 11 and 12), [design system](../../design-system.md), [Phase 3 design](2026-12-26-phase-3-backend-foundation-design.md)

## 1. Intent

Phase 4 gives Spendly its phone app's skeleton: an Expo app that opens on the owner's Android phone, moves between the five main sections, looks like Spendly in light and dark, and proves it can talk to the backend. Phases 5 to 8 then fill the screens with real features without changing the foundation.

**Done when:** the app runs in Expo Go on the owner's phone and shows that it reached the backend (Phase 1 roadmap).

## 2. Goals

- The app opens in Expo Go on the owner's phone from a QR code.
- Five tabs work: Home, History, Add, Budgets, Insights. Settings opens from a profile button at the top right of Home (Phase 1, section 11).
- Colours, spacing and text sizes come from the same `@spendly/design` package the web pages use, so a colour changes in one place.
- Light and dark follow the phone's setting.
- Figtree is the typeface, with tabular figures for amounts.
- Settings shows whether the backend is reachable, using `GET /api/v1/health`.
- The app's request code already understands the Phase 3 error format and request IDs, so Phase 5 can build on it.
- Tests run on GitHub with the backend and design tests.

## 3. Not in this phase

- Sign-in, accounts and real data (Phase 5). The screens show friendly placeholders that say what's coming.
- The offline queue, SQLite and SecureStore (Phases 5 and 6). They're installed when first used, not before.
- A development build, an app icon on the phone, and the Play Store. **Owner's choice: Expo Go for now.** A development build comes before testers.
- Hosting. The phone reaches the backend on the owner's computer over Wi-Fi.

### What would make this a failure

- Colours or sizes copied into the app by hand instead of imported, so the web and phone drift apart.
- A screen that only works in light mode or at normal text size.
- The backend opened to the network without the owner choosing it.

## 4. Approaches considered

### Running on the phone

1. **Expo Go. Chosen (owner).** Scan a QR code and changes appear as files are saved. No build or account needed. Every library in the Phase 1 stack works in it.
2. Development build through EAS. It looks like the real app with its own icon, but needs an Expo account and about 15 minutes per build. Needed later, not yet.
3. Local Android build. Needs Android Studio and its SDK, which this computer doesn't have.

### Reaching the backend

1. **Same Wi-Fi, opt-in (call).** The phone calls the computer's Wi-Fi address on port 8080. The backend is reachable from the network only when `.env` says so. The app finds the computer's address from Expo's development server, so no address is typed in.
2. A public tunnel to the computer. It works across networks, but puts the backend on the internet. Not needed while the phone and computer share Wi-Fi.
3. Hosting now. Phase 3 deferred it to Phase 8 (owner).

### Where the app lives

1. **`mobile/` as an npm workspace beside `design/` (call).** It imports `@spendly/design` directly. Expo supports workspaces without extra setup since SDK 52.
2. A separate repository. It would copy the design values, which is the failure in section 3.

## 5. The app

### Versions (checked on 26 December 2026)

Expo SDK 58 (`expo` 58.1.x), React Native 0.88, React 19.3.0 (pinned across the workspace, since two copies of React break the app), Expo Router 58, TanStack Query 5, Axios 1.23, Reanimated 4, `react-native-svg` 15, Figtree through `@expo-google-fonts/figtree`, and `jest-expo` 58 for tests. The project is created with `create-expo-app` and pinned through `npx expo install`, so versions match SDK 58. JavaScript, as in the Phase 1 stack.

### Folders

```
mobile/
  app/                     Expo Router: each file is a screen. Tabs come from `expo-router/js-tabs`
    _layout.js             fonts, theme, data loading
    (tabs)/_layout.js      the five tabs
    (tabs)/index.js        Home
    (tabs)/history.js
    (tabs)/add.js
    (tabs)/budgets.js
    (tabs)/insights.js
    settings.js            opens from Home
  src/
    theme/                 turns @spendly/design into React Native styles; light and dark
    api/                   Axios client, error reading, health check
    components/            Screen, Text, Button, Card, Placeholder, ConnectionStatus
  test/
```

### Screens

- **Home:** the greeting area and a profile button that opens Settings. A placeholder card says balances and spending arrive once sign-in is built.
- **History, Budgets, Insights:** each a titled placeholder in the Phase 2 empty-state style, saying what will appear there.
- **Add:** the centre tab, styled as the mint button from the Phase 2 mockups. It shows the quick-add keypad layout without saving, labelled as a preview. Saving arrives in Phase 6.
- **Settings:** theme shown as "Follows your phone", the app version, and **Connection**: "Connected to Spendly" with the server address, or "Can't reach Spendly" with a Try again button and a short hint ("Is the backend running, and is the phone on the same Wi-Fi?").

Layouts follow the Phase 2 screens in `design/screens/`. Components are built for React Native, not copied from the web (Phase 1, section 11).

### Theme

- `src/theme` reads `colors`, `space`, `radius`, `type` and `motion` from `@spendly/design` and picks the light or dark set from the phone's setting.
- Amounts use `formatRupees` from the same package, with Figtree's tabular figures.
- Text respects the phone's font size. Touch targets are at least 44 points. Animations are skipped when the phone asks for reduced motion.

### Talking to the backend

- **Address:** `EXPO_PUBLIC_API_URL` if set. Otherwise, in development, the computer's address from Expo's development server with port 8080, such as `http://192.168.88.3:8080`. The address isn't secret, so an `EXPO_PUBLIC_` variable is fine. No secrets go into the app.
- **Client:** one Axios instance with the base address, `/api/v1` paths, a 10-second timeout, and an `X-Request-Id` sent with each request.
- **Errors:** every failure becomes one shape the screens use: `{ kind, code, title, detail, requestId, fieldErrors }`. `kind` is `network` (no answer), `timeout`, `problem` (a Phase 3 error body) or `unexpected`. Screens show the title and detail, never raw error text.
- **Health:** a TanStack Query hook calls `/api/v1/health` when Settings opens and on Try again. UP means connected; DOWN (503) shows "Spendly's server is up but its database isn't"; no answer shows the Wi-Fi hint.

## 6. Backend change

- `compose.yaml` publishes port 8080 on `${BACKEND_BIND:-127.0.0.1}`. The default stays this computer only.
- For phone testing, the owner sets `BACKEND_BIND=0.0.0.0` in `.env`. `.env.example` explains that this makes the backend reachable from the Wi-Fi network, and to use it only on a trusted home network.
- Windows may ask once whether Docker may accept connections on private networks. The owner answers that.
- No change to the Java code. Phones don't use CORS, so `CORS_ALLOWED_ORIGINS` is unchanged.

## 7. Testing

`jest-expo` with React Native Testing Library, written test first:

- **Theme:** light and dark use the exact `@spendly/design` values; every text and background pair the app uses passes 4.5:1 (reusing `contrastRatio`).
- **API errors:** a network failure, a timeout, a 401 problem, a 400 validation problem with field errors, and a non-JSON 500 each become the right shape, and the request ID is kept.
- **Address:** `EXPO_PUBLIC_API_URL` wins; otherwise the development server's host is used with port 8080.
- **Connection status:** shows Connected for UP, the database message for DOWN, and the Wi-Fi hint with Try again for no answer.
- **Navigation:** all five tabs render, and the profile button opens Settings.

CI gains a `mobile` job: `npm ci`, the mobile tests, and `npx expo-doctor`, which checks the versions match SDK 58.

**Manual check on the owner's phone**, the one step only the owner can do: open in Expo Go, visit every tab in light and dark, set the phone's text to its largest size, and see "Connected to Spendly" in Settings. Then stop the backend, tap Try again, and see the Wi-Fi hint.

## 8. Left to the builder

Component internals, exact placeholder wording within the Phase 2 voice ("plain and calm"), tab icon drawings (Phase 2 icon style, drawn with `react-native-svg`), and test file layout.

## 9. Security and privacy

- The app holds no secrets, tokens or personal data in this phase.
- The backend is reachable from the network only when the owner sets `BACKEND_BIND=0.0.0.0`, and only on port 8080; the database stays on this computer.
- Request logs on the backend still record only method, path, status and time.
