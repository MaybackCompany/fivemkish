# Historical founder-playbook UI/UX reference

> Retained for decision history. `design.md`, `SPEC.md`, and the rendered
> landing page govern current product typography, color, offer names,
> navigation, and shell behavior.

# FiveMCoach — UI/UX Values & Guidelines

Scope: the founder-playbook growth execution (capture → convert → compound). Surgical + slop-cleanup, **not** a reskin. Sources tagged: `[FD]` frontend-design · `[IMP]` impeccable · `[SYS]` existing committed system · `[STYLE]` your global style rules · `[FP]` founder-playbook.

## Values (the stance)

1. **Preserve the identity.** Electric blue `#0091FF` (on `--orange` token), OKLCH ramp, pure-black dark / cream `#F8F6EE` light one-canvas, landing-v2 system, Lenis scroll. This brand is already committed → identity-preservation wins; we do not repalette or reskin. `[IMP][SYS]`
2. **One signature, quiet around it.** The page earns ONE memorable moment (the "broken server → live" proof, and the roadmap reveal). Everything else stays disciplined. Spend boldness once. `[FD]`
3. **Clarity beats cleverness.** Copy names the buyer's win in plain words; a control says what it does. Specific > clever. `[IMP]`
4. **Capture is a designed surface, not a popup.** The email gate is a first-class step in the flow, paced and on-brand, never an afterthought modal. `[FP]`
5. **Accessibility + motion floor, non-negotiable.** Contrast ≥4.5:1 body / ≥3:1 large, visible keyboard focus, `prefers-reduced-motion` alt on every animation. `[IMP]`
6. **Serious, not hyped.** No income claims, no fake scarcity, plain verbs. Trust is the moat. `[FP][STYLE]`

## Guidelines (rules for the changes we ship)

### G1 — Kill the numbered-eyebrow scaffolding `[IMP ban]`
Today every section carries `01 · How it works … 10 · FAQ`. That is the "numbered section markers as default scaffolding" + "eyebrow on every section" tell. **Remove them.** Keep numbering on exactly ONE place — the 4-step onboarding (Diagnose→Roadmap→Build→Launch) where order is real information. Elsewhere, let the heading + spacing carry section identity.

### G2 — Pricing presentation
- **One value stack, one source of truth.** Use the PricingPaths line-items + totals ($1,930 / $3,805 / $7,455) everywhere; [BentoPerks](../../src/components/about/BentoPerksSection.tsx) must restate the *same* items and totals, not a second set of dollar values. `[FP]`
- **Three-number display:** `Total value $X · You pay $Y · You keep $Z`. Dollar-kept, not "72% off". `[FP]`
- **Drop the Quarterly cadence.** Three chips max: Monthly / Yearly / Lifetime. Fewer choices, less paralysis. `[FP]`
- **No new card grids.** The pricing + bento are already card-dense; don't add more identical card rows. `[IMP ban]`

### G3 — Hero
- **Outcome-led H1**, naming the buyer's win, with `one team` demoted to the enemy-killer subhead. `[FP]`
- **No em dash in the H1 or any user-facing copy** — use a period. (Your global rule.) `[STYLE]`
  - Ship copy: **"A FiveM server players don't quit. Built with you, live in 14 days."**
- Display ceiling: `clamp()` max ≤ 6rem, letter-spacing ≥ −0.04em, `text-wrap: balance`. Test the H1 at every breakpoint — no overflow. `[IMP]`
- Hero image = the **end state** (a full, busy server / packed city), not the process or a UI screenshot. `[FD][IMP]`

### G4 — Quiz + capture (the merged flow)
- **One flow** replaces PlanQuiz / `/quiz` / Checkup / StackBuilder. ~6 questions, recommends a plan, builds the roadmap. `[FP]`
- **Teaser → gate → deliverable:** show phase-1 + the verdict free; require email to unlock the full roadmap on-screen **and** email the PDF. `[FP]`
- The gate is a designed step with a progress indicator, not a layout-shift modal.
- **Don't gate content behind a class-triggered reveal transition** (it never fires on headless/hidden tabs → ships blank). Content visible by default; motion enhances. `[IMP]`
- Wire to existing [`/api/leads`](../../src/app/api/leads/route.ts) + [drip](../../src/lib/lead-emails.ts). Reuse the Checkup capture pattern. Redirect old quiz routes here. `[ponytail — no new infra]`

### G5 — Motion (new work only; existing locked motion preserved)
- Transitions ≤ 200ms, no `transition-all`, animate transform/opacity only. `[STYLE]`
- Ease-out (quart/quint/expo), no bounce. Reduced-motion alt required. `[IMP]`

### G6 — Copy register
- Sentence case, active voice, plain verbs, no filler, no emoji on landing, no em dashes. `[IMP][STYLE]`
- Buttons name the result and keep the name through the flow ("Get my roadmap" → screen says "Your roadmap"). `[IMP]`
- Errors/empties give direction, not mood. `[IMP]`

### G7 — Slop guard (check every change against these) `[IMP absolute bans]`
No gradient text · no side-stripe accent borders >1px · no glassmorphism by default · no hero-metric template · no identical card grids · no text overflow at any breakpoint.

## Acceptance gate (before any change ships)
- [ ] Contrast verified (≥4.5:1 body).
- [ ] Keyboard focus visible; reduced-motion path exists.
- [ ] No new numbered eyebrow; no `[IMP]` ban introduced.
- [ ] Mobile + tablet: no overflow, no clipped dropdowns.
- [ ] Copy: sentence case, active, no em dash, no income claim.
- [ ] Capture path posts to `/api/leads` and fires the drip.
