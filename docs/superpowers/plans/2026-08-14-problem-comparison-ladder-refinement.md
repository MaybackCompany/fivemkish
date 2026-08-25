# Problem Comparison Ladder Refinement Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the FiveMCoach supported comparison path a spacious four-step icon ladder while preserving the approved comparison content and behavior.

**Architecture:** Keep `ProblemContrast` as the only React owner. Overlay four percentage-positioned HTML milestone markers on the decorative guided SVG so Lucide icons stay circular and optically centered at every aspect ratio, then adjust only the comparison CSS for wider desktop composition, sequential reveal motion, and responsive fallback.

**Tech Stack:** Next.js 16, React 19, TypeScript, next-intl, Motion, Lucide React, CSS.

## Global Constraints

- Preserve all existing copy, localization, cards, outcomes, summaries, analytics, and CTA destination `#journey`.
- Use Compass, MessageCircleMore, BookOpenCheck, and Rocket for Direction, Context, Playbook, and Launch.
- Keep the unsupported graph icon-free.
- Keep graph content decorative with `aria-hidden="true"`.
- Use existing V3 semantic tokens and dependencies only.
- Animate only opacity, scale, and SVG stroke-dashoffset; respect `prefers-reduced-motion`.
- Preserve unrelated dirty-worktree changes.
- Do not create Git commits unless explicitly requested by the user.

---

### Task 1: Four-step icon ladder markup contract

**Files:**
- Modify: `src/components/landing-v3/ProblemContrast.tsx`
- Modify: `src/__tests__/landing-v3-offer.test.ts`

**Interfaces:**
- Consumes: existing Lucide imports and `ComparisonRoute({ guided }: { guided: boolean })`
- Produces: `GUIDED_MILESTONES` and four `.lv3-momentum-chart__milestone` overlays in the guided graph only

- [x] **Step 1: Add a failing source-contract test**

Add a focused test that reads `ProblemContrast.tsx` and asserts the four ladder keys and the milestone class are present:

```ts
it("keeps the supported route as a four-step icon ladder", () => {
  const problem = read("src/components/landing-v3/ProblemContrast.tsx");

  expect(problem).toContain('key: "direction"');
  expect(problem).toContain('key: "context"');
  expect(problem).toContain('key: "playbook"');
  expect(problem).toContain('key: "launch"');
  expect(problem).toContain("lv3-momentum-chart__milestone");
});
```

- [x] **Step 2: Run the focused test and confirm failure**

Run: `pnpm exec vitest run src/__tests__/landing-v3-offer.test.ts`

Expected: FAIL because `GUIDED_MILESTONES` and the milestone class do not exist.

- [x] **Step 3: Add the milestone definition**

Add beside the existing action arrays:

```tsx
const GUIDED_MILESTONES = [
  { key: "direction", Icon: Compass, x: 5.77, y: 80 },
  { key: "context", Icon: MessageCircleMore, x: 41.92, y: 57.27 },
  { key: "playbook", Icon: BookOpenCheck, x: 76.54, y: 25 },
  { key: "launch", Icon: Rocket, x: 94.62, y: 8.18 },
] as const;
```

- [x] **Step 4: Replace guided plain circles with centered icon overlays**

Remove the existing guided points group. Immediately after the SVG, map `GUIDED_MILESTONES` only when `guided` is true. Position each marker with percentage custom properties matching the normalized path coordinates:

```tsx
{guided ? (
  <div className="lv3-momentum-chart__milestones">
    {GUIDED_MILESTONES.map(({ key, Icon, x, y }, index) => (
      <span
        key={key}
        className="lv3-momentum-chart__milestone"
        style={{ "--milestone-x": `${x}%`, "--milestone-y": `${y}%`, "--milestone-index": index } as CSSProperties}
      >
        <span className="lv3-momentum-chart__milestone-icon">
        <Icon aria-hidden="true" />
        </span>
      </span>
    ))}
  </div>
) : null}
```

Import `type CSSProperties` from React. The entire chart remains within the existing `aria-hidden="true"` wrapper.

- [x] **Step 5: Run focused tests and TypeScript**

Run:

```bash
pnpm exec vitest run src/__tests__/landing-v3-offer.test.ts
pnpm exec tsc --noEmit
```

Expected: PASS.

### Task 2: Spacious frame, optical centering, and ladder motion

**Files:**
- Modify: `src/components/landing-v3/landing-v3.css`

**Interfaces:**
- Consumes: `.lv3-contrast`, `.lv3-contrast__lane`, `.lv3-momentum-chart__milestone`, and `--milestone-index`
- Produces: a wider desktop frame and responsive icon ladder

- [x] **Step 1: Open the desktop composition**

Set the comparison max width to `1180px`, lane padding to `52px 32px 30px`, lane-head minimum height to `124px`, graph height to `210px`, graph margin to `20px 0 30px`, behavior gap to `14px`, and behavior-card padding to `22px 16px` with a `168px` minimum height.

- [x] **Step 2: Style optically centered milestone circles**

Add rules that anchor each marker to the graph's `14px` inset and keep its inner icon circle optically centered:

```css
.lv3-momentum-chart__milestones {
  position: absolute;
  inset: 14px;
  pointer-events: none;
}
.lv3-momentum-chart__milestone {
  position: absolute;
  top: var(--milestone-y);
  left: var(--milestone-x);
  display: block;
  width: 40px;
  height: 40px;
  transform: translate(-50%, -50%);
}
.lv3-momentum-chart__milestone-icon {
  display: grid;
  width: 40px;
  height: 40px;
  place-items: center;
  border: 2px solid var(--accent);
  border-radius: 50%;
  background: var(--surface);
  color: var(--accent);
  box-shadow: 0 0 0 6px var(--accent-ghost);
}
.lv3-momentum-chart__milestone-icon svg {
  display: block;
  width: 16px;
  height: 16px;
  stroke-width: 1.8;
}
.lv3-momentum-chart__milestone:last-child .lv3-momentum-chart__milestone-icon {
  background: var(--accent);
  color: var(--accent-ink);
}
```

- [x] **Step 3: Add sequential reveal motion**

Reveal milestones with opacity and scale using the custom index:

```css
.lv3-contrast[data-rin] .lv3-momentum-chart__milestone-icon {
  animation: lv3MilestoneIn 420ms cubic-bezier(.16,1,.3,1) calc(420ms + var(--milestone-index) * 90ms) both;
}
@keyframes lv3MilestoneIn {
  from { opacity: 0; transform: scale(.72); }
  to { opacity: 1; transform: scale(1); }
}
```

- [x] **Step 4: Keep tablet and mobile comfortable**

At `max-width: 960px`, keep the existing `680px` stacked width and use `28px` lane side padding. At `max-width: 560px`, use a `160px` graph height, set both SVG and milestone insets to `10px`, and scale milestone wrappers/circles to `34px` with `14px` icons so all four remain visible without clipping.

- [x] **Step 5: Preserve reduced motion**

Include `.lv3-momentum-chart__milestone` in the existing comparison reduced-motion selector so milestones render immediately without animation.

- [x] **Step 6: Run CSS and TypeScript checks**

Run:

```bash
git diff --check -- src/components/landing-v3/landing-v3.css
pnpm exec tsc --noEmit
```

Expected: PASS.

### Task 3: Browser verification

**Files:**
- Verify: `src/components/landing-v3/ProblemContrast.tsx`
- Verify: `src/components/landing-v3/landing-v3.css`
- Verify: `src/__tests__/landing-v3-offer.test.ts`

**Interfaces:**
- Consumes: completed ladder refinement
- Produces: desktop/mobile/theme verification evidence

- [x] **Step 1: Run focused automated checks**

Run:

```bash
pnpm exec vitest run src/__tests__/landing-v3-offer.test.ts
pnpm exec tsc --noEmit
```

Expected: all pass.

- [x] **Step 2: Verify desktop light and dark mode**

At approximately `1440×1000`, confirm the comparison uses the wider frame, both panels have equal dimensions, four icons are centered on the rising path, cards have visible breathing room, the unsupported path remains icon-free, and the CTA remains `#journey`.

- [x] **Step 3: Verify mobile**

At approximately `390×844`, confirm the panels stack, all four ladder icons remain visible, cards and outcome labels do not clip, and horizontal overflow is zero.

- [ ] **Step 4: Verify motion and console**

Confirm the route and milestones reveal once, reduced-motion CSS renders the complete ladder immediately, and the browser console contains no warnings or errors caused by the section.
