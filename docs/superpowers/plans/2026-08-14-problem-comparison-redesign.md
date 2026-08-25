# Problem Comparison Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Recompose the FiveMCoach `#problem` comparison to match the supplied two-option reference while preserving FiveMCoach content, tokens, behavior, localization, and accessibility.

**Architecture:** Keep `ProblemContrast` as the sole React owner of the section. Replace the generic chart presentation with two purpose-built decorative route illustrations, then restyle the existing action and outcome lists into symmetrical three-column comparison units. Extend the existing `landingV3.problem` namespace with one localized comparison heading and verify the result with the existing focused test, TypeScript, and browser QA.

**Tech Stack:** Next.js 16, React 19, TypeScript, next-intl, Motion, Lucide React, CSS.

## Global Constraints

- Preserve all existing FiveMCoach copy and CTA behavior except for the new localized heading `You have 2 options:`.
- Do not copy Vantage branding, claims, colors, or language.
- Use only existing V3 semantic tokens and dependencies.
- Keep SVG routes decorative and hidden from assistive technology.
- Animate only opacity and SVG stroke-dashoffset; respect `prefers-reduced-motion`.
- Preserve unrelated dirty-worktree changes.
- Do not create Git commits unless the user explicitly requests them.

---

### Task 1: Localized comparison heading contract

**Files:**
- Modify: `src/messages/en.json`
- Modify: `src/messages/es.json`
- Modify: `src/messages/fr.json`
- Modify: `src/messages/pt-BR.json`
- Modify: `src/messages/de.json`
- Modify: `src/__tests__/landing-v3-offer.test.ts`

**Interfaces:**
- Consumes: `useTranslations("landingV3.problem")`
- Produces: `landingV3.problem.optionsTitle: string` in every supported locale

- [x] **Step 1: Extend the locale-contract test**

Add this assertion beside the existing `landingV3.problem.decision` assertion:

```ts
expect(messages.landingV3.problem.optionsTitle).toBeTruthy();
```

- [x] **Step 2: Run the focused test and confirm the contract fails**

Run: `pnpm exec vitest run src/__tests__/landing-v3-offer.test.ts`

Expected: FAIL because `optionsTitle` is missing.

- [x] **Step 3: Add the localized values**

Add `optionsTitle` immediately after `aria` in each `landingV3.problem` object:

```json
// en
"optionsTitle": "You have 2 options:"

// es
"optionsTitle": "Tienes 2 opciones:"

// fr
"optionsTitle": "Vous avez 2 options :"

// pt-BR
"optionsTitle": "Você tem 2 opções:"

// de
"optionsTitle": "Du hast 2 Optionen:"
```

- [x] **Step 4: Run the focused test again**

Run: `pnpm exec vitest run src/__tests__/landing-v3-offer.test.ts`

Expected: PASS.

### Task 2: Reference-faithful comparison markup and route artwork

**Files:**
- Modify: `src/components/landing-v3/ProblemContrast.tsx`

**Interfaces:**
- Consumes: `landingV3.problem.optionsTitle`, existing action/outcome arrays, `useReducedMotion`
- Produces: `ComparisonRoute({ guided }: { guided: boolean }): JSX.Element`

- [x] **Step 1: Replace `MomentumChart` with a purpose-built decorative route**

Implement `ComparisonRoute` with a shared `viewBox="0 0 520 220"`. The uncertain SVG uses a dotted looping path and three small `?` text nodes; the guided SVG uses four horizontal guides, a dotted rising path, three simple circular milestones, and a final endpoint. Set `aria-hidden="true"` on the wrapper.

Use these path values:

```ts
const route = guided
  ? "M30 176 C110 168 155 145 218 126 C282 106 340 78 398 55 C442 38 472 25 492 18"
  : "M28 72 C78 12 126 120 86 160 C58 190 150 196 178 130 C205 66 143 28 226 36 C304 43 248 174 318 183 C384 191 346 70 414 64 C474 59 508 125 458 161";
```

Keep no icon components inside the graph. Use ordinary SVG circles and text only so graph markers cannot misalign.

- [x] **Step 2: Add the comparison heading and semantic frame**

Render:

```tsx
<h3 className="lv3-contrast__title">{t("optionsTitle")}</h3>
<div className="lv3-contrast reveal" aria-label={t("aria")}>
```

Keep both `<article>` elements and all existing localized content.

- [x] **Step 3: Preserve the content lists while enabling card composition**

Keep `UNCERTAIN_ACTIONS`, `GUIDED_ACTIONS`, `UNCERTAIN_OUTCOMES`, and `GUIDED_OUTCOMES` unchanged. Keep each action as semantic `<li>` with icon, `<strong>`, and `<span>`. Keep outcome labels visible alongside their icons.

- [x] **Step 4: Run TypeScript**

Run: `pnpm exec tsc --noEmit`

Expected: PASS.

### Task 3: Reference-faithful responsive styling

**Files:**
- Modify: `src/components/landing-v3/landing-v3.css`

**Interfaces:**
- Consumes: the existing `.lv3-contrast*` class names and V3 semantic tokens
- Produces: desktop two-panel comparison and stacked mobile comparison

- [x] **Step 1: Build the shared frame and top-edge labels**

Add `.lv3-contrast__title` centered above the frame. Set `.lv3-contrast` to two equal columns with a narrow shared seam. Give each lane top padding for the overlapping label. Position `.lv3-contrast__label` absolutely at `top: 0; left: 50%` with `transform: translate(-50%, -50%)`. Center `.lv3-contrast__lane-head` and align panel heights.

- [x] **Step 2: Style the route artwork**

Use one restrained neutral illustration on the left and an accent-tinted illustration on the right. Define dotted route strokes with `stroke-dasharray`, retain visible grid guides only on the guided path, and style simple SVG milestone circles without embedded icon components.

- [x] **Step 3: Convert behavior lists into three-up cards**

Set `.lv3-contrast__choices` to `grid-template-columns: repeat(3, minmax(0, 1fr))`. Each `<li>` becomes a vertically centered card with its icon above the title and description. Use a minimum height that supports localization expansion without clipping.

- [x] **Step 4: Convert outcome pills into rectangular status blocks**

Remove pill radii. Use compact rounded rectangles with neutral surfaces on the left and accessible accent surfaces on the right. Keep icon and label centered and use the existing semantic colors.

- [x] **Step 5: Center and separate summaries**

Center `.lv3-contrast__summary`, add a subtle top border, and keep both panel summaries aligned at the bottom.

- [x] **Step 6: Add responsive rules**

At the existing tablet breakpoint, stack the two panels when three cards no longer remain readable. At `max-width: 560px`, keep the route compact, stack behavior cards into one column, and stack outcome blocks if translated labels would clip. Confirm no fixed widths cause overflow.

- [x] **Step 7: Preserve motion and reduced-motion behavior**

Reuse the existing `[data-rin]` reveal contract. Animate route stroke-dashoffset and illustration opacity once. Ensure the existing reduced-motion rule renders the final route without animation.

### Task 4: Verification and focused cleanup

**Files:**
- Verify: `src/components/landing-v3/ProblemContrast.tsx`
- Verify: `src/components/landing-v3/landing-v3.css`
- Verify: `src/messages/*.json`
- Verify: `src/__tests__/landing-v3-offer.test.ts`

**Interfaces:**
- Consumes: completed comparison section
- Produces: evidence that the redesign is functional and responsive

- [x] **Step 1: Run focused automated checks**

Run:

```bash
pnpm exec vitest run src/__tests__/landing-v3-offer.test.ts
pnpm exec tsc --noEmit
git diff --check -- src/components/landing-v3/ProblemContrast.tsx src/components/landing-v3/landing-v3.css src/messages/en.json src/messages/es.json src/messages/fr.json src/messages/pt-BR.json src/messages/de.json src/__tests__/landing-v3-offer.test.ts
```

Expected: all commands pass.

- [x] **Step 2: Verify desktop light mode**

Open `http://127.0.0.1:3012/#problem` at approximately `1440×1000`. Confirm the title, overlapping labels, centered headers, route illustrations, three-up action cards, rectangular outcomes, aligned summaries, and unchanged CTA.

- [x] **Step 3: Verify desktop dark mode**

Switch the existing theme control to dark. Confirm neutral and accent surfaces remain legible, graph lines remain visible, and no text relies on color alone.

- [x] **Step 4: Verify mobile and accessibility behavior**

At approximately `390×844`, confirm the panels stack, cards do not clip, there is no horizontal overflow, and the page remains keyboard navigable. Emulate reduced motion and confirm route artwork renders in its final state without delayed content.

- [x] **Step 5: Inspect browser errors and final diff**

Confirm no console errors, failed requests caused by the section, or unrelated file changes introduced by this task.
