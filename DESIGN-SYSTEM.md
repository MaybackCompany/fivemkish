# Historical design-system migration reference

> This file is retained for implementation history. `design.md` and the
> rendered FiveMCoach landing page are the canonical visual source of truth.
> Where this document mentions Space Grotesk, a legacy orange token, or a
> conflicting component rule, follow `design.md`.

# Quasar / FiveM Coach — Design System (architect spec)

The contract every UI agent builds to. Goal: clean, spacious, premium, single-brand. Dark-first, light parity. FiveM/GTA-RP audience, Apple/SaaS-modern restraint. One product feel across landing, app, admin, checkout.

---

## 1. Color — harmony first (60 / 30 / 10)
- **60% canvas (neutral):** near-black dark / warm cream light. The room everything sits in.
- **30% structure (neutral-2):** elevated surfaces, borders, muted text. Quiet.
- **10% accent:** single-orange `--orange`. ONLY for action, progress, focus, "good/done". Scarcity = it pops. If everything is orange, nothing is.
- **Semantic:** red `--danger` = errors ONLY. Nothing else is red.
- **Brand colors** (Discord blurple, Tebex blue, qbcore/esx/fivem) live ONLY inside their logos/chips — never as UI accent.
- **Temperature: commit to WARM neutrals.** Orange is warm + light theme is cream (warm). Remove all blue-tinted grays/shadows (the `rgba(6,20,35,...)` blue shadows + oklch hue-220-235 surfaces). Neutrals lean a hair warm so the whole brand is one temperature = cohesive.
- **Gradients:** orange→`--orange-hi` only, low opacity. NO purple, NO multi-hue, NO cyan.
- **Success = orange** on marketing/conversion surfaces (one positive color); keep a real green only deep in app data viz if needed, never on landing.
- Every color via token. Zero raw hex / default Tailwind palette in components.

## 2. Space — make it breathe (the "spacious + clean" mandate)
- One spacing scale, 4px base. Section vertical padding fluid: `clamp(72px, 8vh, 112px)` (app-wide, not just landing).
- One container: `max-width 1200px`, 24px gutters; content never edge-to-edge on wide screens (center, don't stretch).
- One idea per section. Generous gaps between groups; tight gaps within a group (proximity = relationship).
- Cards: comfortable internal padding (20–28px), never cramped. Lists: clear row rhythm.
- Whitespace is the design, not empty space to fill.

## 3. Type — one scale
- Display + H1/H2/H3 = Space Grotesk (`--font-display`), tight tracking (-0.02 to -0.03em), line-height 1.04–1.18.
- Body = Geist; labels/eyebrows/mono = Geist Mono, uppercase, 0.14em tracking.
- Promote landing's `.t-display/.t-h1/.t-h2/.t-h3/.t-eyebrow` to a global `<Heading>`/type layer so admin/checkout/community stop inventing `text-3xl…6xl` (161 ad-hoc sizes today).
- One display face only — resolve the Geist-vs-Space-Grotesk `--font-display` conflict.

## 4. Surface — elevation + radius
- One radius ramp: sm 8 / md 10 / lg 16 / xl 22 / 2xl 28 / pill. Kill the 3 competing scales + 33 hardcoded `rounded-[Npx]`.
- One shadow ramp: 4 warm-tinted levels (`--shadow-1..4`). Ban bespoke `shadow-[...]` (66 today, blue- vs brown-tinted = inconsistent light). Elevation should feel like one light source.
- Borders: hairline `--border`; cards prefer subtle ring or 1px border, pick ONE (ui/card uses ring; ad-hoc uses border — align to ring).

## 5. Motion — purposeful "feel"
- **Entrance (scroll reveal):** translateY(18px) + fade + faint blur(4px) → settle, 600–700ms `cubic-bezier(.16,1,.3,1)`, staggered per item. Reduced-motion fully guarded. (Landing's reveal system — extend app-wide via one controller.)
- **Interaction:** ≤200ms, transform/opacity only. Hover = lift `translateY(-2px)` or `scale(1.01–1.02)` + orange ring/glow. No `transition-all`, no layout-prop animation, nothing >200ms for UI state.
- **Signature accents, used sparingly:** border-beam on the ONE primary CTA per view; number-ticker for stats; marquee for logo row; shine on premium tier only. Effects earn their place.
- Lottie/WebGL: dynamic-import, reduced-motion gated, never block LCP.

## 6. Per-section intention (orchestration)
Every section = one user question + one primary action, in one rhythm:
`eyebrow (where am I / context) → headline (the promise) → proof or visual (believe it) → ONE primary CTA (do it)`.
- Consistent header system everywhere (numbered eyebrow + H2 + subtext) — already canonical on landing; apply to all marketing + app section headers.
- Hierarchy: the eye lands on headline → scans proof → finds the orange CTA. One orange CTA per viewport.
- Empty states are designed (icon + one line + action), never blank.
- Scannable for non-technical FiveM owners: short lines, concrete nouns, no jargon walls.

## 7. Component strategy — shadcn is the system of record
- **shadcn/ui = base** (tokens, primitives, structure). Everything inherits our single-orange tokens.
- **Magic UI = motion/effects layer** (border-beam, shine, marquee, number-ticker, blur-fade) — already partly present, keep.
- **21st.dev / HeroUI = cherry-pick ONLY** for specific gaps shadcn is bare on (event calendar, data table, stepper, charts, richer inputs) — and RE-THEME onto our tokens before adopting. Do NOT wholesale-mix three libraries (that recreates the inconsistency we're killing). One primitive = one source.
- Adopt the canonical primitives now (button/card/badge/dialog/skeleton are unused today) + build the 11 missing form/table ones. Codemod raw `<button>`/cards/pills/inputs onto them.
- Decision needed from user when a gap has no clean shadcn/Magic UI fit → flagged in AUDIT-REPORT (event calendar, charts, stepper, order-bump).

## 8. Definition of done (per surface)
✓ dark + light both correct, AA contrast ✓ single-orange (orange/neutral/red only) ✓ tokens only, no raw hex/default-palette ✓ one type/space/radius/shadow scale ✓ shadcn/MagicUI primitives (no hand-rolled) ✓ entrance reveal + ≤200ms interactions, reduced-motion safe ✓ section has clear intent + one primary CTA ✓ designed empty/loading/error states ✓ responsive 390→2560, no horizontal overflow ✓ tsc clean.
