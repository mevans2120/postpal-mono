# PostPal monorepo

A clinic-prescribed recovery companion (see README.md). It's an npm workspaces monorepo:

- `apps/app`: Expo Router (iOS, Android and web).
- `packages/ui`: the Daybook UI, built with NativeWind, a vanilla Zustand store and react-native-svg.
- `packages/content`: the Zod 4 schema plus the clinic copy (`avc-ufe`, `demo-pae`).

## Commands

- `npm test` runs the Jest projects `content`, `ui` (node) and `ui-rn` (React Native). To run one project: `npx jest --selectProjects ui-rn <file>`.
- `npm run typecheck` and `npm run build` (which is `expo export`). Run all three before committing.
- Dev server: `npx expo start` in `apps/app` (Metro on port 8081).

## Workflow

- Plans live in `docs/plans/YYYY-MM-DD-<topic>.md`, and design explorations in `docs/design/<feature>-concepts-<MMDDYY>/`.
- Decisions get IDs in the plan (D1, R2, A1…). When one changes, add a "Revised <date>" note to it rather than rewriting it.
- Work on feature branches with PRs to `main`. Don't push new work to a branch whose PR is already merged.

## Architecture decisions (don't undo without a plan)

1. **Content is data, checked when it loads.** There is one procedure-agnostic Zod schema in `packages/content`. A new procedure or clinic is a content file, not a code change (`demo-pae` proves it). The schema is parsed at module load, so bad clinic copy fails the build, not the patient. Clinic-voiced copy goes in content; per-patient values (name, procedure date) come in as props. (monorepo-poc-design, onboarding D3)
2. **One UI for every platform.** The app uses Expo Router with React Native Web; the Next.js `apps/web` is retired. `packages/ui` has no platform branches, and `apps/app` is a thin shell (fonts, demo seeds, routing). (expo-rnw-port)
3. **Logic goes in pure helpers and the store; components render.** `derive.ts` holds the pure functions (ranges, chart days, load). One vanilla Zustand store is created per `<Daybook>` mount, with the phases `onboard | checkin | page`, and data comes in as options (`symptomsByDay`, `initialAnswers`). Test logic in the `ui` project and views in `ui-rn`.
4. **No backend, no persistence and no contact actions yet.** State resets on reload. Signals like `detailsFlagged` are recorded, but nothing reads them. There is no "call the clinic" button anywhere until there's a backend and a decision on how patients reach a person (onboarding D2, check-in M3). The app points to what the clinic says instead.
5. **Symptoms are one catalogue per procedure.** Each day's `checkin` refers to catalogue ids, with that day's `usual` range and an interpreter. A symptom's colour is its catalogue position (`sym-1..7`, never cycled; a test caps catalogues at 7). Only answers *above* the range are flagged. (checkin-rating D6–D8, landing revisions R2)
6. **Tokens have one source.** `packages/ui/tokens.js` is CommonJS because Metro and Tailwind evaluate the config as plain JS; `tokens.d.ts` is typed by hand for autocomplete. NativeWind means Tailwind v3, not v4. (color-tokens)
7. **The DOM-to-RN rules apply everywhere.** Set line heights and letter-spacing in px. Load a separate font family for each weight and italic; never rely on synthesized bold or italic. Use Reanimated with `useReducedMotion()` for motion. Use the typography primitives rather than re-deriving these values. (expo-rnw-port)
8. **Prototype tools are for demos only.** The long-press day switcher, `startWithOnboarding` and the seeded answers in `apps/app/src/app/index.tsx` exist for demos. Product logic must not depend on them.

## Copy rule (patient-facing text)

- State facts. Never say how she feels, give no verdicts, and never say "missed".
- Clinical ranges and thresholds in content stay marked `// PLACEHOLDER — needs clinic sign-off` until the clinic confirms them.

## Styling

- Use semantic tokens from `packages/ui/tokens.js` only. There is no dark mode yet.
- `cn()` is exported from `packages/ui/src/primitives/typography.tsx`.
- Use inline or SVG props only where className can't express the value (computed chart geometry, for example).
- Touch targets are at least 44pt (`min-h-11`).

## Testing gotchas

- Zod 4 `.parse` error messages are JSON, so their quotes are escaped. Match them with `\\?"`.
- react-native-svg colours turn into ARGB payloads in tests, so find SVG marks by `testID`.
- Testing Library skips elements hidden from accessibility. Pass `{ includeHiddenElements: true }` when you mean to find them.

## Simulator and device

- Relaunch in the simulator: `xcrun simctl terminate booted com.mevans212.app; xcrun simctl launch booted com.mevans212.app`.
- The prototype's day switcher opens with a long-press on the top-right corner.
- `apps/app/ios` and `apps/app/android` are generated and gitignored.
- A phone build that runs without the Mac is a Release build, made from `apps/app/ios`:
  `xcodebuild -workspace app.xcworkspace -scheme app -configuration Release -destination 'id=<device>' -derivedDataPath build/device DEVELOPMENT_TEAM=<team> -allowProvisioningUpdates build`.
  Then install it with `xcrun devicectl device install app --device <device> build/device/Build/Products/Release-iphoneos/app.app`.
  With a free Apple team, the app stops opening after 7 days.
