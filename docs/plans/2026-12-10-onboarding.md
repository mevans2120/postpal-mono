# Onboarding Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build the Daybook's pre-procedure onboarding (Concept 1, revised: "Plain and short") in `@postpal/ui` on React Native: three factual screens that hand off to the day-1 check-in.

**Architecture:** Onboarding is one more phase, `onboard`, in the existing Zustand store. It steps 0→2 before `checkin`, then finishes into a fresh day-1 check-in. The copy is clinic content: a new optional `onboarding` block in `ProcedureContentSchema`, with `{firstName}` / `{procedureDate}` template tokens. The patient's identity and date come in as a new `patient` prop on `<Daybook>`, not as content. The shell swaps its whole body (status row, scroll view, Next bar) for an `<Onboarding>` view while the phase is `onboard`.

**Tech Stack:** Expo / React Native / react-native-web, NativeWind (Tailwind v3 preset), Zustand vanilla store, Zod content schema, Reanimated `FadeInDown` settle, Jest (node project for the store and derive code, jest-expo + RNTL for components).

**Design source of truth:** `docs/design/onboarding-components-070826/onboarding-concept-1b-plain.html`, which has the three screens, the "something's wrong" state, and the exact copy. The original `onboarding-concept-1-sequential.html` is superseded; use it only for the layout CSS values that 1b inherits unchanged.

**Copy rule (applies to every string in this feature):** state facts. Never tell the patient how she feels, will feel, or what she's worried about. Button labels name the action ("Continue"), not a feeling ("I'm ready"). Hero sentences carry no clay-italic emotional emphasis. This is the same rule the Daybook copy pass applied (commits `65bbfbe`, `98a552e`, `fb18e48`).

---

## Decisions

1. **Three screens:** welcome → details check → how it works (which is also the hand-off). There is no honest-expectations screen; the day-1 page already covers what to expect, written for that day.
2. **"No, something's wrong" stays inside onboarding and offers no contact button.** The design overview rules out any "Call Carrie" action during onboarding. The details step swaps to a "Let your clinic know." state with one **Continue**. It records `detailsFlagged: true` in the store, which nothing reads yet; it becomes a real signal when there is a backend.
3. **Onboarding copy is content, the patient is a prop.** Clinic-voiced copy lives in `@postpal/content` next to the day copy, so another clinic or procedure gets its own onboarding as data. The first name and procedure date are per-patient and come in through a `patient` prop.
4. **No back navigation.** The design has none and every screen is a single forward action.
5. **No persistence.** State resets on reload, like the rest of the prototype. The app starts in onboarding when told to (`startWithOnboarding`; the demo app does), and the dev switcher gets a **Setup** pill to re-enter it for demos.
6. **`demo-pae` gets no onboarding.** `onboarding` is optional in the schema, so the PAE receipt still renders with zero UI changes and no Setup pill.
7. **Deferred:** Concept 3's optional "see what's coming" arc, and Concept 2's letter. See *Out of scope*.

---

## Context the engineer needs

- **Workspaces:** npm workspaces. `packages/content` (`@postpal/content`, Zod schema + clinic copy), `packages/ui` (`@postpal/ui`, all RN components + store), `apps/app` (Expo Router app; `src/app/index.tsx` mounts `<Daybook>`).
- **Tests:** `npm test` from the repo root runs three Jest projects: `content` (node), `ui` (node: **only** `src/store.test.ts` and `src/derive.test.ts`, per `packages/ui/jest.config.js` `testMatch`), and `ui-rn` (jest-expo: `src/**/*.rn.test.tsx`). A single file: `npx jest packages/ui/src/store.test.ts`.
- **Typecheck / build:** `npm run typecheck`; `npm run build` (Expo web export). Run both before each commit.
- **Rendering helper:** `renderWithStore(day, ui)` in `packages/ui/src/test-utils.tsx` gives a component a fresh store and returns a proxied store whose actions run inside `act()`. Task 3 adds an options arg to it.
- **RN styling rules** (see the header of `packages/ui/src/primitives/typography.tsx`): line-height must be px (`leading-[33px]`), letter-spacing is px not em, and italic/bold are separate font families (`font-serif-italic`, `font-sans-bold`). Never use `italic` / `font-bold`. Colors are tokens only (`bg-clay-fill`, `text-clay-deep`, `bg-pine`, `border-line`, …) from `packages/ui/tokens.js`; never hex (the dev switcher is the one deliberate exception).
- **Copy markup:** copy strings may contain only `<em>` and `<b>` (enforced by `CopyString`). Render them with `renderCopy(copy, { … })`, never raw.
- **Contrast rules:** white text only on `clay-fill` or `pine`; small clay text uses `clay-deep`.
- **Settle animation:** views wrap blocks in `<Animated.View entering={settleEntering(settle, reduceMotion, delayMs)}>` and remount per key. See `NotedView.tsx`.

---

### Task 1: Content schema: `onboarding` block + template tokens

**Files:**
- Modify: `packages/content/src/schema.ts`
- Test: `packages/content/src/schema.test.ts`

**Step 1: Write the failing tests** (append to `schema.test.ts`)

```ts
import { OnboardingSchema, ONBOARDING_TOKENS } from './schema';

const validOnboarding = {
  welcome: { hero: 'Hi {firstName}. Your clinic set up PostPal for your procedure on {procedureDate}.', sub: 'It has your clinic’s instructions.', cta: 'Continue' },
  details: {
    eyebrow: 'YOUR DETAILS', hero: 'Is this right?', cta: "Yes, that's right", wrongCta: "No, something's wrong",
    wrongHero: 'Let your clinic know.', wrongBody: 'Tell them what needs changing.', wrongCta2: 'Continue'
  },
  how: { eyebrow: 'HOW IT WORKS', hero: 'Starting the day after your procedure:', points: ['A check-in.', 'A page.', 'Symptom look-up.'], cta: 'Go to my Daybook' }
};

describe('OnboardingSchema', () => {
  it('accepts the three-step onboarding block', () => {
    expect(OnboardingSchema.parse(validOnboarding)).toBeTruthy();
  });
  it('rejects an unknown template token', () => {
    const bad = { ...validOnboarding, welcome: { ...validOnboarding.welcome, hero: 'Hi {lastName}' } };
    expect(() => OnboardingSchema.parse(bad)).toThrow(/unknown template token \{lastName\}/);
  });
  it('requires at least one how-it-works point', () => {
    const bad = { ...validOnboarding, how: { ...validOnboarding.how, points: [] } };
    expect(() => OnboardingSchema.parse(bad)).toThrow();
  });
  it('exports the allowed tokens', () => {
    expect(ONBOARDING_TOKENS).toEqual(['firstName', 'procedureDate']);
  });
});
```

**Step 2: Run to verify it fails**

Run: `npx jest packages/content/src/schema.test.ts`
Expected: FAIL, `OnboardingSchema` is not exported.

**Step 3: Implement** (in `schema.ts`, above `ProcedureContentSchema`)

```ts
/** Per-patient values filled into onboarding copy at render (@postpal/ui fillTemplate). */
export const ONBOARDING_TOKENS = ['firstName', 'procedureDate'] as const;
export type OnboardingToken = (typeof ONBOARDING_TOKENS)[number];

/** A CopyString that may also carry {firstName} / {procedureDate} tokens — no others. */
const TemplateCopy = CopyString.superRefine((s, ctx) => {
  for (const [, name] of s.matchAll(/\{(\w+)\}/g)) {
    if (!(ONBOARDING_TOKENS as readonly string[]).includes(name)) {
      ctx.addIssue({ code: 'custom', message: `unknown template token {${name}}` });
    }
  }
});

export const OnboardingSchema = z.object({
  welcome: z.object({ hero: TemplateCopy, sub: TemplateCopy, cta: z.string() }),
  details: z.object({
    eyebrow: z.string(), hero: TemplateCopy, cta: z.string(), wrongCta: z.string(),
    wrongHero: TemplateCopy, wrongBody: TemplateCopy, wrongCta2: z.string()
  }),
  how: z.object({ eyebrow: z.string(), hero: TemplateCopy, points: z.array(TemplateCopy).min(1), cta: z.string() })
});
export type Onboarding = z.infer<typeof OnboardingSchema>;
```

Then add `onboarding: OnboardingSchema.optional()` to `ProcedureContentSchema`.

The welcome eyebrow is not a field: the UI renders `meta.clinic.toUpperCase()`, so it can't drift from the clinic name.

**Step 4: Run to verify it passes**

Run: `npx jest packages/content`
Expected: PASS. Existing content tests stay green because `onboarding` is optional.

**Step 5: Commit**

```bash
git add packages/content/src/schema.ts packages/content/src/schema.test.ts
git commit -m "feat(content): optional onboarding block with template tokens"
```

---

### Task 2: AVC/UFE onboarding copy

**Files:**
- Create: `packages/content/src/avc-ufe/onboarding.ts`
- Modify: `packages/content/src/avc-ufe/index.ts`
- Test: `packages/content/src/avc-ufe/avc-ufe.test.ts`

**Step 1: Write the failing test** (append)

```ts
it('ships an onboarding block for the pilot clinic', () => {
  expect(avcUfe.onboarding?.details.eyebrow).toBe('YOUR DETAILS');
  expect(avcUfe.onboarding?.welcome.hero).toContain('{firstName}');
  expect(avcUfe.onboarding?.how.points).toHaveLength(3);
});
```

**Step 2: Run to verify it fails**

Run: `npx jest packages/content/src/avc-ufe`
Expected: FAIL, `onboarding` is undefined.

**Step 3: Implement.** Copy verbatim from `onboarding-concept-1b-plain.html`, with "Maya" → `{firstName}` and "February 12" → `{procedureDate}`:

```ts
import type { Onboarding } from '../schema';

export const onboarding: Onboarding = {
  welcome: {
    hero: 'Hi {firstName}. Your clinic set up PostPal for your procedure on {procedureDate}.',
    sub: "It has your clinic's instructions for each day of your recovery.",
    cta: 'Continue'
  },
  details: {
    eyebrow: 'YOUR DETAILS',
    hero: 'Is this right?',
    cta: "Yes, that's right",
    wrongCta: "No, something's wrong",
    wrongHero: 'Let your clinic know.',
    wrongBody: "Tell Advanced Vascular Centers what needs changing at your next call or visit. They'll update it.",
    wrongCta2: 'Continue'
  },
  how: {
    eyebrow: 'HOW IT WORKS',
    hero: 'Starting the day after your procedure:',
    points: [
      'Each morning, a one-tap check-in.',
      "A page with what's typical that day, your medicines, and what you can and can't do yet.",
      'Look up any symptom to see what your clinic says about it.'
    ],
    cta: 'Go to my Daybook'
  }
};
```

In `avc-ufe/index.ts`, `import { onboarding } from './onboarding';` and add `onboarding` to the parsed object.

**Step 4: Run to verify it passes**

Run: `npx jest packages/content`
Expected: PASS.

**Step 5: Commit**

```bash
git add packages/content/src/avc-ufe
git commit -m "feat(content): AVC/UFE onboarding copy"
```

---

### Task 3: Pure helpers + store: the `onboard` phase

**Files:**
- Modify: `packages/ui/src/derive.ts`, `packages/ui/src/store.ts`, `packages/ui/src/test-utils.tsx`
- Test: `packages/ui/src/derive.test.ts`, `packages/ui/src/store.test.ts`

**Step 1: Write the failing tests**

Append to `derive.test.ts`:

```ts
import { fillTemplate, procedureDateFacts } from './derive';

describe('fillTemplate', () => {
  it('fills known tokens and leaves markup alone', () => {
    expect(fillTemplate('Hi {firstName} — <b>{procedureDate}</b>', { firstName: 'Maya', procedureDate: 'February 12' }))
      .toBe('Hi Maya — <b>February 12</b>');
  });
});

describe('procedureDateFacts', () => {
  const today = new Date(2027, 1, 8); // Feb 8 2027, local
  it('formats the long date and countdown', () => {
    expect(procedureDateFacts('2027-02-12', today)).toEqual({ longDate: 'February 12', countdown: 'IN 4 DAYS' });
  });
  it.each([
    ['2027-02-09', 'TOMORROW'],
    ['2027-02-08', 'TODAY'],
    ['2027-02-01', null]
  ])('countdown for %s is %s', (iso, countdown) => {
    expect(procedureDateFacts(iso, today).countdown).toBe(countdown);
  });
});
```

Append to `store.test.ts`:

```ts
describe('onboarding', () => {
  it('starts in onboard step 0 when asked', () => {
    expect(createDaybookStore(1, { onboarding: true }).getState())
      .toMatchObject({ phase: 'onboard', onboardStep: 0, detailsFlagged: false, day: 1 });
  });
  it('defaults to the check-in (existing behavior unchanged)', () => {
    expect(createDaybookStore(5).getState()).toMatchObject({ phase: 'checkin', onboardStep: 0 });
  });
  it('nextOnboardStep advances and clamps at the last step', () => {
    const store = createDaybookStore(1, { onboarding: true });
    for (let i = 0; i < 10; i++) store.getState().nextOnboardStep();
    expect(store.getState().onboardStep).toBe(2);
  });
  it('flagDetails records the flag without advancing', () => {
    const store = createDaybookStore(1, { onboarding: true });
    store.getState().nextOnboardStep();
    store.getState().flagDetails();
    expect(store.getState()).toMatchObject({ onboardStep: 1, detailsFlagged: true });
  });
  it('finishOnboarding lands on a fresh day-1 check-in', () => {
    const store = createDaybookStore(5, { onboarding: true });
    store.getState().finishOnboarding();
    expect(store.getState()).toMatchObject({ phase: 'checkin', day: 1, face: null, onboardStep: 0 });
  });
  it('detailsFlagged survives finishing onboarding and switching days', () => {
    const store = createDaybookStore(1, { onboarding: true });
    store.getState().flagDetails();
    store.getState().finishOnboarding();
    expect(store.getState().detailsFlagged).toBe(true);
    store.getState().switchDay(5);
    expect(store.getState().detailsFlagged).toBe(true);
  });
  it('startOnboarding clears a previous detailsFlagged', () => {
    const store = createDaybookStore(1, { onboarding: true });
    store.getState().flagDetails();
    store.getState().finishOnboarding();
    store.getState().startOnboarding();
    expect(store.getState().detailsFlagged).toBe(false);
  });
  it('startOnboarding re-enters from anywhere (dev Setup pill)', () => {
    const store = createDaybookStore(10);
    store.getState().selectFace(1);
    store.getState().startOnboarding();
    expect(store.getState()).toMatchObject({ phase: 'onboard', onboardStep: 0, detailsFlagged: false, sheet: null });
  });
});
```

**Step 2: Run to verify they fail**

Run: `npx jest packages/ui/src/derive.test.ts packages/ui/src/store.test.ts`
Expected: FAIL, missing exports, unknown option and actions.

**Step 3: Implement**

`derive.ts`:

```ts
import type { OnboardingToken } from '@postpal/content';

export function fillTemplate(copy: string, vars: Record<OnboardingToken, string>): string {
  return copy.replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? vars[name as OnboardingToken] : m));
}

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

export interface ProcedureDateFacts {
  longDate: string;              // "February 12"
  countdown: string | null;      // "IN 4 DAYS" | "TOMORROW" | "TODAY" | null once past
}

/** isoDate is a calendar date (YYYY-MM-DD), parsed as LOCAL midnight — never
 *  new Date(iso), which parses as UTC and shifts the day west of Greenwich.
 *  Math.round absorbs DST hour shifts between the two midnights. */
export function procedureDateFacts(isoDate: string, today: Date): ProcedureDateFacts {
  const [y, m, d] = isoDate.split('-').map(Number);
  const proc = new Date(y, m - 1, d);
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const days = Math.round((proc.getTime() - start.getTime()) / 86_400_000);
  const countdown = days > 1 ? `IN ${days} DAYS` : days === 1 ? 'TOMORROW' : days === 0 ? 'TODAY' : null;
  return { longDate: `${MONTHS[m - 1]} ${d}`, countdown };
}
```

`store.ts`:
- `export type Phase = 'onboard' | 'checkin' | 'noted' | 'page';`
- `export const ONBOARD_STEPS = 3;`
- Add the state fields `onboardStep: number; detailsFlagged: boolean;` and the actions `startOnboarding`, `nextOnboardStep`, `flagDetails`, `finishOnboarding` to `DaybookState`.
- `fresh(day)` also resets `onboardStep: 0`. `detailsFlagged` is **not** in `fresh()`: it starts `false` in the initial state, survives `finishOnboarding` and `switchDay` (that's when it matters), and only `startOnboarding` clears it.
- `createDaybookStore(initialDay: number, opts: { onboarding?: boolean } = {})`, with `phase: opts.onboarding ? 'onboard' : 'checkin'` in the initial state.
- Actions:

```ts
startOnboarding: () => set({ ...fresh(1), phase: 'onboard', detailsFlagged: false }),
nextOnboardStep: () => set((s) => ({ onboardStep: Math.min(s.onboardStep + 1, ONBOARD_STEPS - 1) })),
flagDetails: () => set({ detailsFlagged: true }),
finishOnboarding: () => set({ ...fresh(1) }),          // logged survives, like switchDay
```

`test-utils.tsx`: give `renderWithStore` a third optional arg `opts?: { onboarding?: boolean }` and forward it to `createDaybookStore`.

**Step 4: Run to verify they pass**

Run: `npx jest packages/ui/src/derive.test.ts packages/ui/src/store.test.ts && npm run typecheck`
Expected: PASS. The shell's phase ternary falls through to `TodayPage` until Task 6, which still typechecks.

**Step 5: Commit**

```bash
git add packages/ui/src/derive.ts packages/ui/src/derive.test.ts packages/ui/src/store.ts packages/ui/src/store.test.ts packages/ui/src/test-utils.tsx
git commit -m "feat(ui): onboard phase + procedure-date helpers"
```

---

### Task 4: Primitives: `Button` and `ProgressDots`

These are the two pieces the design adds. `Button` is used only by onboarding for now; moving the interpreter's inline buttons onto it is a separate refactor and out of scope.

**Files:**
- Create: `packages/ui/src/primitives/Button.tsx`, `packages/ui/src/primitives/ProgressDots.tsx`
- Test: `packages/ui/src/primitives/onboardingPrimitives.rn.test.tsx`

**Step 1: Write the failing tests**

```tsx
import { render, screen, fireEvent } from '@testing-library/react-native';
import { Button } from './Button';
import { ProgressDots } from './ProgressDots';

describe('Button', () => {
  it.each([
    ['primary', 'bg-clay-fill'],
    ['pine', 'bg-pine'],
    ['ghost', 'border-line']
  ] as const)('%s variant uses %s', (variant, cls) => {
    render(<Button variant={variant} label="Go" onPress={() => {}} />);
    expect(screen.getByRole('button', { name: 'Go' }).props.className).toContain(cls);
  });
  it('fires onPress', () => {
    const onPress = jest.fn();
    render(<Button variant="primary" label="Go" onPress={onPress} />);
    fireEvent.press(screen.getByRole('button', { name: 'Go' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe('ProgressDots', () => {
  it('announces the step and marks exactly one dot current', () => {
    render(<ProgressDots count={3} current={1} />);
    expect(screen.getByLabelText('Step 2 of 3')).toBeTruthy();
    expect(screen.getAllByTestId('dot-on')).toHaveLength(1);
    expect(screen.getAllByTestId('dot')).toHaveLength(2);
  });
});
```

**Step 2: Run to verify it fails**

Run: `npx jest packages/ui/src/primitives/onboardingPrimitives.rn.test.tsx`
Expected: FAIL, modules not found.

**Step 3: Implement.** Values come from the mockup's `.btn` and `.dots` CSS (`.btn`: 15px vertical padding, 14px/700 Albert Sans, full pill; ghost: 1.5px `line` border, `mut` text, 13px padding; `.dots i`: 7px, active pill 22×7 in `clay`):

```tsx
// Button.tsx
import { Pressable, Text } from 'react-native';

export type ButtonVariant = 'primary' | 'pine' | 'ghost';
const box: Record<ButtonVariant, string> = {
  primary: 'bg-clay-fill py-[15px]',
  pine: 'bg-pine py-[15px]',
  ghost: 'border-[1.5px] border-line py-[13px]'
};
const text: Record<ButtonVariant, string> = { primary: 'text-white', pine: 'text-white', ghost: 'text-mut' };

export interface ButtonProps { variant: ButtonVariant; label: string; onPress: () => void }

/** Full-width pill button (design .btn). White text only on clay-fill / pine (contrast rule). */
export function Button({ variant, label, onPress }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className={`w-full items-center justify-center rounded-full px-2.5 ${box[variant]}`}
    >
      <Text className={`font-sans-bold text-[14px] ${text[variant]}`}>{label}</Text>
    </Pressable>
  );
}
```

```tsx
// ProgressDots.tsx
import { View } from 'react-native';

export interface ProgressDotsProps { count: number; current: number }

/** Design .dots: a clay pill for the current step, line-colored dots otherwise. */
export function ProgressDots({ count, current }: ProgressDotsProps) {
  return (
    <View accessible accessibilityLabel={`Step ${current + 1} of ${count}`} className="flex-row justify-center gap-[7px] mb-1.5">
      {Array.from({ length: count }, (_, i) =>
        i === current
          ? <View key={i} testID="dot-on" className="h-[7px] w-[22px] rounded-[4px] bg-clay" />
          : <View key={i} testID="dot" className="h-[7px] w-[7px] rounded-full bg-line" />
      )}
    </View>
  );
}
```

**Step 4: Run to verify it passes**

Run: `npx jest packages/ui/src/primitives/onboardingPrimitives.rn.test.tsx`
Expected: PASS.

**Step 5: Commit**

```bash
git add packages/ui/src/primitives/Button.tsx packages/ui/src/primitives/ProgressDots.tsx packages/ui/src/primitives/onboardingPrimitives.rn.test.tsx
git commit -m "feat(ui): Button and ProgressDots primitives"
```

---

### Task 5: The `<Onboarding>` view

One component that renders the current step. The step body scrolls (for large Dynamic Type), and the dots and buttons are pinned at the foot, matching the design's `.cta` block.

**Files:**
- Create: `packages/ui/src/onboarding/Onboarding.tsx`
- Modify: `packages/ui/src/index.ts` (export `Patient`)
- Test: `packages/ui/src/onboarding/Onboarding.rn.test.tsx`

**Props:**

```ts
export interface Patient {
  firstName: string;
  /** Calendar date of the procedure, YYYY-MM-DD (local). */
  procedureDate: string;
}
export interface OnboardingProps {
  content: ProcedureContent;   // must carry content.onboarding (the shell guarantees it)
  patient: Patient;
  today: Date;
}
```

**Step 1: Write the failing tests**

```tsx
import { screen, fireEvent } from '@testing-library/react-native';
import { avcUfe } from '@postpal/content';
import { renderWithStore } from '../test-utils';
import { Onboarding } from './Onboarding';

const patient = { firstName: 'Maya', procedureDate: '2027-02-12' };
const today = new Date(2027, 1, 8);
const mount = () =>
  renderWithStore(1, <Onboarding content={avcUfe} patient={patient} today={today} />, { onboarding: true });
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

describe('Onboarding', () => {
  it('welcome: clinic eyebrow, filled hero, step 1 of 3', () => {
    mount();
    expect(screen.getByText('ADVANCED VASCULAR CENTERS')).toBeTruthy();
    expect(screen.getByText('Hi Maya. Your clinic set up PostPal for your procedure on February 12.')).toBeTruthy();
    expect(screen.getByLabelText('Step 1 of 3')).toBeTruthy();
  });

  it('details: shows procedure, date with countdown, and clinic', () => {
    mount();
    press('Continue');
    expect(screen.getByText('Uterine fibroid embolization (UFE)')).toBeTruthy();
    expect(screen.getByText(/February 12/)).toBeTruthy();
    expect(screen.getByText('IN 4 DAYS')).toBeTruthy();
    expect(screen.getByText('Advanced Vascular Centers')).toBeTruthy();
  });

  it("No, something's wrong: swaps to the clinic note, flags, and Continue advances", () => {
    const store = mount();
    press('Continue');
    press("No, something's wrong");
    expect(store.getState().detailsFlagged).toBe(true);
    expect(screen.getByText('Let your clinic know.')).toBeTruthy();
    expect(screen.queryByText('IN 4 DAYS')).toBeNull();
    press('Continue');
    expect(screen.getByText('HOW IT WORKS')).toBeTruthy();
  });

  it('how it works lists the three points and hands off to the day-1 check-in', () => {
    const store = mount();
    press('Continue');
    press("Yes, that's right");
    expect(screen.getByText('Each morning, a one-tap check-in.')).toBeTruthy();
    expect(screen.getByLabelText('Step 3 of 3')).toBeTruthy();
    press('Go to my Daybook');
    expect(store.getState()).toMatchObject({ phase: 'checkin', day: 1 });
  });

  it('no clinic-contact action anywhere in the flow', () => {
    mount();
    for (const cta of ['Continue', "Yes, that's right"]) {
      expect(screen.queryByText(/call/i)).toBeNull();
      press(cta);
    }
    expect(screen.queryByText(/call/i)).toBeNull();
  });
});
```

The "no call" check is a regex over all rendered text. The "something's wrong" body ("at your next call or visit") is only on screen in the flagged state, which this test doesn't enter.

**Step 2: Run to verify it fails**

Run: `npx jest packages/ui/src/onboarding`
Expected: FAIL, module not found.

**Step 3: Implement**

Map the mockup's classes to RN: `.eyebrow` = `typography.eyebrow`; `.bigtext` = `typography.hero` with `mt-[14px]`; `.hero-sub` = `font-sans text-[13.5px] leading-[22px] text-mut mt-4`; `.body` = `typography.body` with `mt-4`; `.confirmcard` = `bg-card border border-line rounded-[18px] px-4 mt-[22px]` with rows split by `border-b border-line py-[15px]`; `.factline .k` = `typography.factK` at `w-[104px]`; `.factline .v` = `font-serif text-[15px] text-ink`; the countdown `<b>` = `font-sans-bold text-[11.5px] text-clay-deep`; `.point` = `flex-row gap-3.5 mt-5` with the index in `font-serif-italic text-[23px] text-clay w-5` and text in `font-serif text-[15px] leading-[22px] text-ink`.

```tsx
export function Onboarding({ content, patient, today }: OnboardingProps) {
  const ob = content.onboarding;
  if (!ob) throw new Error('Onboarding rendered for content without an onboarding block');
  const step = useDaybook((s) => s.onboardStep);
  const flagged = useDaybook((s) => s.detailsFlagged);
  const next = useDaybook((s) => s.nextOnboardStep);
  const flagDetails = useDaybook((s) => s.flagDetails);
  const finish = useDaybook((s) => s.finishOnboarding);
  const reduceMotion = useReducedMotion();

  const { longDate, countdown } = procedureDateFacts(patient.procedureDate, today);
  const fill = (s: string) => fillTemplate(s, { firstName: patient.firstName, procedureDate: longDate });

  // Build `eyebrow`, `body` (ReactNode) and `actions` (ReactNode) per the table below.
  …
  return (
    <View className="flex-1">
      <ScrollView className="flex-1" contentContainerClassName="px-6 pt-[66px] pb-6">
        {/* keyed by step (and flagged) so the settle entrance replays per screen */}
        <Animated.View key={`${step}:${flagged}`} entering={settleEntering(true, reduceMotion)}>
          <Text className={typography.eyebrow}>{eyebrow}</Text>
          {body}
        </Animated.View>
      </ScrollView>
      <View className="px-6 pb-4 gap-2.5">
        <ProgressDots count={ONBOARD_STEPS} current={step} />
        {actions}
      </View>
    </View>
  );
}
```

| step | eyebrow | body | actions |
|---|---|---|---|
| 0 welcome | `meta.clinic.toUpperCase()` | hero `fill(welcome.hero)`, sub | primary `welcome.cta` → `next` |
| 1 details, not flagged | `details.eyebrow` | hero; card: PROCEDURE `meta.procedure` / DATE `longDate` + (if `countdown`) ` · ` + countdown in the `<b>` style / CLINIC `meta.clinic` | primary `details.cta` → `next`; ghost `details.wrongCta` → `flagDetails` |
| 1 details, flagged | `details.eyebrow` | hero `wrongHero`, body `fill(wrongBody)` | primary `details.wrongCta2` → `next` |
| 2 how | `how.eyebrow` | hero; `how.points` numbered 1…n | **pine** `how.cta` → `finish` |

Render every hero and body through `renderCopy`. No string in this feature carries `<em>` today, so give `renderCopy` the plain ink class for `em`; don't reintroduce clay italics (see the copy rule).

`pt-[66px]` is the status row's 22px plus the check-in's 44px hero offset, so the onboarding eyebrow lands where the check-in eyebrow will after the hand-off. The shell hides the status row during onboarding (Task 6).

The mockup's PROCEDURE value reads "Uterine fibroid embolization", while `meta.procedure` is "Uterine fibroid embolization (UFE)". Use `meta.procedure` as-is rather than adding a field.

**Step 4: Run to verify it passes**

Run: `npx jest packages/ui/src/onboarding && npm run typecheck`
Expected: PASS.

**Step 5: Commit**

```bash
git add packages/ui/src/onboarding packages/ui/src/index.ts
git commit -m "feat(ui): three-step onboarding view"
```

---

### Task 6: Wire into the shell, the dev switcher, and the app

**Files:**
- Modify: `packages/ui/src/daybook/Daybook.tsx`, `packages/ui/src/daybook/DaySwitcher.tsx`, `apps/app/src/app/index.tsx`
- Test: `packages/ui/src/daybook/daybook.rn.test.tsx`

**Step 1: Write the failing tests** (append to `daybook.rn.test.tsx`)

```tsx
const patient = { firstName: 'Maya', procedureDate: '2027-02-12' };
const today = new Date(2027, 1, 8);
const props = { content: avcUfe, statusLabel: 'Maya · UFE Feb 12', patient, today };

describe('Daybook onboarding', () => {
  it('starts in onboarding when asked, with no status row and no Next bar', () => {
    render(<Daybook {...props} startWithOnboarding />);
    expect(screen.getByText('ADVANCED VASCULAR CENTERS')).toBeTruthy();
    expect(screen.queryByText('Maya · UFE Feb 12')).toBeNull();
    expect(screen.queryByLabelText('Feeling something? Check a symptom')).toBeNull();
  });

  it('finishing lands on the day-1 check-in with the Next bar back', () => {
    render(<Daybook {...props} startWithOnboarding />);
    for (const cta of ['Continue', "Yes, that's right", 'Go to my Daybook']) {
      fireEvent.press(screen.getByRole('button', { name: cta }));
    }
    expect(screen.getByText('DAY 1 · MORNING CHECK-IN')).toBeTruthy();
    expect(screen.getByLabelText('Feeling something? Check a symptom')).toBeTruthy();
  });

  it('the dev Setup pill re-enters onboarding', () => {
    render(<Daybook {...props} initialDay={5} />);
    fireEvent.press(screen.getByLabelText('Setup'));
    expect(screen.getByText('ADVANCED VASCULAR CENTERS')).toBeTruthy();
  });

  it('no Setup pill without a patient', () => {
    render(<Daybook content={avcUfe} initialDay={5} statusLabel="Maya · UFE Feb 12" />);
    expect(screen.queryByLabelText('Setup')).toBeNull();
  });
});
```

**Step 2: Run to verify it fails**

Run: `npx jest packages/ui/src/daybook/daybook.rn.test.tsx`
Expected: the new cases FAIL; the existing ones still pass.

**Step 3: Implement**

`Daybook.tsx`:
- New props: `patient?: Patient`, `today?: Date` (defaults to `new Date()`; injectable for tests and demos), `startWithOnboarding?: boolean`.
- `const canOnboard = Boolean(patient && content.onboarding);` If `startWithOnboarding && !canOnboard`, throw a clear error. That's developer misuse, so fail loudly rather than silently showing the check-in.
- Create the store with `createDaybookStore(initialDay, { onboarding: startWithOnboarding })`.
- In `DaybookBody`, before the ScrollView/StatusRow/NextBar: `if (phase === 'onboard') return <Onboarding content={content} patient={patient!} today={today} />;` with a comment that `canOnboard` guarantees `patient` here. That hides all three. Leave `<SheetHost>` out of the onboarding branch; nothing opens a sheet there.
- Pass `canOnboard` to `DaySwitcher`.

`DaySwitcher.tsx`:
- New prop `canOnboard: boolean`. When true, render one extra pill **before** the day pills: text `Setup`, `accessibilityLabel="Setup"`, active when `phase === 'onboard'`, `onPress={startOnboarding}`. Day pills are active only when `phase !== 'onboard' && n === currentDay`. Keep the deliberate dev grays.

`apps/app/src/app/index.tsx`:

```tsx
// Demo patient: procedure 4 days out, so onboarding reads "IN 4 DAYS".
// toISOString() is UTC, so in a US evening this can be a day off; fine for a demo.
const procedureDate = new Date(Date.now() + 4 * 86_400_000).toISOString().slice(0, 10);

<Daybook content={avcUfe} initialDay={5} statusLabel="Maya · UFE Feb 12"
  patient={{ firstName: 'Maya', procedureDate }} />
```

Pass `startWithOnboarding` (in place of `initialDay={5}`), so the demo opens on onboarding the way a patient first sees it. The dev switcher still jumps straight to any day, and Setup replays onboarding.

**Step 4: Run to verify it passes**

Run: `npm test && npm run typecheck && npm run build`
Expected: all three Jest projects PASS, typecheck clean, export succeeds. The `demo-pae` test passes unchanged (no patient → no Setup pill, no onboarding).

**Step 5: Commit**

```bash
git add packages/ui/src/daybook apps/app/src/app/index.tsx
git commit -m "feat(ui): wire onboarding into the Daybook shell + dev Setup pill"
```

---

### Task 7: Verify in the real app (iOS simulator + web)

No code. This is the check the unit tests can't do: layout, fonts, settle motion, safe areas.

1. Check ports first: `lsof -i :8081` (Metro). Reuse a running Metro, or kill a stale one by PID. Start with `npx expo start` from `apps/app` if none is running; the dev build in the simulator shows a yellow warning banner when Metro is down.
2. Relaunch the app in the booted simulator: `xcrun simctl terminate booted com.mevans212.app && xcrun simctl launch booted com.mevans212.app`.
3. Tap **Setup**. Step through all three screens and screenshot each: `xcrun simctl io booted screenshot <scratchpad>/onboard-<n>.png`.
4. Compare each against `onboarding-concept-1b-plain.html`: clinic eyebrow, hero size (no clay italics), card rows and the clay-deep countdown, clay-fill primary, ghost "something's wrong", pine "Go to my Daybook", and the clay pill dot.
5. Run the "No, something's wrong" path once.
6. Confirm the hand-off lands on **DAY 1 · MORNING CHECK-IN** with the Next bar visible.
7. Turn on **Reduce Motion** (Settings → Accessibility → Motion) and confirm steps switch without the fade.
8. Set the largest Dynamic Type size and confirm the how-it-works step scrolls while the button stays pinned.
9. Web: run the Expo web target and repeat the walk-through at 390px wide.
10. Fix anything visual with the smallest change, and commit as `fix(ui): …`.

---

## Out of scope (follow-ups)

- **Optional "see what's coming" arc** (Concept 3), reachable from the welcome. It needs a featured card and an arc rail, and its copy would need the same no-feelings pass (Concept 3's "scary peak" framing doesn't survive it). Plan it separately.
- **Returning-user case** (opening the app after onboarding, or after the procedure date has passed). This needs persistence. Today `countdown` returns `null` past the date and the card shows the date alone, which is safe.
- **Real routing of "something's wrong"** to the clinic. This needs a backend, and the "reduce call volume" decision on how patients reach a person.
- **Moving the interpreter's inline buttons onto `Button`.** It's a pure refactor, so it gets its own commit.
