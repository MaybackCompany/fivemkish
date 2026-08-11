# FiveM Coach by Quasar — Landing design system

This file is the contract for the public landing page. Code that touches
`src/app/[locale]/page.tsx`, `LandingPage.tsx`, `AboutContent.tsx`, or
any section component imported there must follow these rules. PRs that
break them get reverted.

---

## 1. Voice and copy rules

### Banned words and phrases

These never appear in user-facing copy (headlines, subheads, CTAs,
microcopy, badge text):

- **AI-tell verbs:** Unlock, Supercharge, Revolutionize, Effortless,
  Seamless, Leverage, Game-changer, Built different
- **Vague SaaS:** "Choose the perfect plan", "All-in-one solution",
  "Powerful platform", "Built for modern teams", "Start your journey",
  "Scale faster", "Seamless experience", "Take things to the next
  level", "Everything you need to grow"
- **Defensive framing:** "Real builders", "Join for clarity", "100%
  honest" (the word "Real" before a noun the reader could doubt is a
  tell — drop it and let the proof do the work)
- **Banned CTAs:** "Get Started" / "Get started", "Learn more",
  "Click here", "Submit", "Sign up" alone (without context)
- **Gambling/gimmick:** "Spin", "Win", "Mystery", "Roll the dice",
  fake countdowns, "Only 3 spots left" (unless literally true)

### Required style

- **Em-dashes banned in user-facing copy.** Use periods, commas, or
  parentheses. The metadata sweep flags any `—` or `–`.
- **Emojis banned in headlines.** Body copy can use sparingly when the
  meaning needs it (e.g. inside a Discord mock card). Never in h1/h2.
- **Two-sentence headlines** are usually an AI-tell. Default to one
  declarative sentence per h1/h2.
- **Headlines ≤ 3 lines.** No clipping. Verify at 390px, 768px, 1440px.
- **CTA format:** verb + noun. Examples: "Choose My Build Path", "Get
  My Roadmap", "Book a Strategy Call", "Start Builder", "Go Elite",
  "Start Enterprise". No "Learn More" / "Click Here".
- **Address the buyer, not the product.** Bad: "We offer courses".
  Better: "You get a structured FiveM learning path".
- **Show tradeoffs.** A confident page surfaces what it's NOT.
  "Builder is self-serve only. No reviews, no implementation work."

---

## 2. Brand identity

- **Public brand name:** `FiveM Coach by Quasar` (header large +
  `by Quasar` small).
- **Post-login surface:** `Quasar Academy` (vault, dashboard,
  classroom).
- **Legacy name removed from public copy:** `Quasar University` —
  only in one FAQ line if asked.
- **SEO title:** `FiveM Coach by Quasar — FiveM learning, guidance,
  audits, and implementation help.`
- **Footer logo:** `/logos/quasar-academy-footer.png`. Header logo
  `/logos/quasar-store-mini2.png` (the Q glyph).

---

## 3. Color tokens

OKLCH only. No default Tailwind palette (`bg-blue-500`,
`text-purple-600`) in landing files. Defined in `app/globals.css`.

**Brand palette (locked): brown · white · orange. NO blue, NO purple,
NO cyan anywhere on the landing.** Any hue in 180–270 range (cyan,
blue, indigo, violet, magenta) is banned. If you see one, replace it.

**Primary accent (amber/orange, Academy):**
- `oklch(0.72 0.17 68)` — accent base (CTA buttons, eyebrows)
- `oklch(0.78 0.16 70)` — accent hover (lighter)
- `oklch(0.42 0.11 70)` — accent text (eyebrow caps on cream bg)
- Equivalent hex when inline style needed: `#f7a224`

**Builder tier accent (warm brown):**
- `oklch(0.62 0.12 55)` — Builder badge + pill on dark
- `oklch(0.82 0.08 60)` — Builder column header (decision table)
- Equivalent hex: `#8c6239` (mid brown) / `#c89866` (light brown)

**Enterprise tier accent (deep orange):**
- `oklch(0.62 0.16 50)` — Enterprise accent on dark
- Equivalent hex: `#e16600`

**Neutrals (cream + warm browns):**
- `oklch(0.975 0.006 78)` — cream page bg
- `oklch(0.985 0.004 78)` — soft cream card bg
- `oklch(0.17 0.018 255)` — primary text (effectively neutral; the 255
  hue is muted by chroma 0.018 so it reads black; safe to keep)
- `oklch(0.43 0.018 255)` — muted text (same reasoning — near-neutral)
- `oklch(0.18 0.05 55)` — dark warm brown (Process section bg)
- Pure black `#000` — Pricing section bg (deliberate dark slab)

**Hard ceiling:** one chromatic hue family per page. We deviate ONLY
in Pricing where three tier accents (brown, amber, deep orange) are
intentional for tier disambiguation — all three sit in hue 50–70
(warm earth tones), so the palette stays unified.

**If you want to test cyan as a future accent:** open a separate
branch, swap `#f7a224` → `#3ec5d9` system-wide, verify all CTAs and
eyebrows still read against dark and cream bgs. Do NOT mix amber and
cyan in the same surface. Brand is one warm hue family at a time.

---

## 4. Section bg rhythm

Sections must alternate so the eye gets a break. Current order:

| # | Section | bg |
|---|---|---|
| 1 | Hero | cream |
| 2 | LogoSlider | cream |
| 3 | StaticProofStrip "Built on FiveM" | cream |
| 4 | Connector line | cream |
| 5 | AuthorityMentor | cream |
| 6 | TestimonialsMarquee | cream |
| 7 | **Pricing** | **black** |
| 8 | **ProcessSection** | **dark blue** |
| 9 | Server X-Ray | dark warm |
| 10 | BentoPerksSection | cream |
| 11 | GuaranteeSection | cream |
| 12 | FAQSection | cream |
| 13 | Final CTA + Footer | cream → dark |

Sections 7-9 form a dark block that breaks the cream run and signals
"decision area".

---

## 5. Typography scale

`font-display` = Geist (or fallback). Used for h1/h2 and prices.
`font-sans` = Inter (or system). Used for body.

Scale (clamp-based, fluid):
- h1: `clamp(2.5rem, 4vw + 1.5rem, 5.5rem)`
- h2: `clamp(2rem, 2.5vw + 1.25rem, 3.75rem)`
- h3: `clamp(1.25rem, 0.7vw + 1rem, 1.75rem)`
- body: `clamp(0.875rem, 0.2vw + 0.825rem, 1rem)`
- micro: `clamp(0.6875rem, 0.1vw + 0.65rem, 0.75rem)`

Weight:
- Display headlines: `font-black` (900)
- Section headings (h2/h3): `font-semibold` (600) or `font-bold` (700)
- Body: `font-medium` (500) default
- Eyebrow caps: `font-black` + `uppercase` + `tracking-[0.14em]`

---

## 6. Motion budget

- **Animate transform and opacity only.** Never width, height, top,
  left, padding, font-size.
- **Duration ≤ 200ms** for hover/state changes. 600ms allowed for
  rolling-digit price animations.
- **Easing:** `cubic-bezier(0.32, 0.72, 0, 1)` (default) or
  `cubic-bezier(0.16, 1, 0.3, 1)` (price reveal).
- **No `transition-all`.** Always specify the property.
- **`prefers-reduced-motion` honored** — the `SR` scroll-reveal helper
  short-circuits when set.
- **Icon hover motion via `MotionIcon`** wrapper
  (`src/components/icons/hover/MotionIcon.tsx`). Modes: send, bounce,
  pulse, spin, wiggle, scale. Pair with parent `group` class.

---

## 7. CTA system

### Primary CTA (one canonical verb-noun per surface)

- **Landing primary:** `Choose My Build Path` → `#pricing`
- **Hero secondary:** _none._ One CTA only above the fold.
- **Pricing card CTAs:** `Start Builder` / `Go Elite` / `Start
  Enterprise`. Intent-matched per tier, never the same word.
- **X-Ray fallback:** `Get my Server X-Ray` → `/sample-audit`
- **Final CTA:** `Go Elite` (steers most buyers) + `Ask a project
  question` (lower-intent secondary).

### Visual rules

- Rounded-full pill, height 48px minimum (44px hit target).
- Background = accent amber for primary, dark+white text for
  secondary, ghost-bordered for tertiary.
- Always has hover lift (`-translate-y-0.5`) and accent glow shadow.
- Chevron-right icon on the trailing edge, paired with
  `MotionIcon motion="send"`.
- Never full-width on desktop. Mobile = full-width inside card.

---

## 8. Tier system

| Tier | Price (€/USD) | Best for | CTA | Accent |
|---|---|---|---|---|
| Builder | €49.99/mo · €499/yr · €999 lifetime | "For builders who want the system without consultancy." | Start Builder | Quasar blue `#2ba4d9` |
| Elite (highlighted) | €89.99/mo · €899/yr · €649 lifetime | "For serious server owners who want direction." Badge: **Best for serious builders** | Go Elite | Amber `#f7a224` |
| Enterprise | $549.99/mo retainer (monthly only) | "For owners who want Quasar involved in execution, not just advice." | Start Enterprise | Quasar orange `#e16600` |

**Order:** desktop = Builder | Elite | Enterprise. Mobile = Elite
first.

**Pricing toggle:** Monthly / Yearly (BEST VALUE badge) / Lifetime
(∞ glyph). Sliding white pill animates between states.

**Enterprise + Lifetime:** renders "Monthly only" notice + disabled
"Switch to Monthly" placeholder CTA. Enterprise has no lifetime offer
because of scoped implementation hours.

**Lifetime tiers:** Builder Lifetime €999, Elite Lifetime €649.
Surfaced inside the toggle. No separate anchor row.

---

## 9. Section purpose audit

Every section earns its place. If it doesn't pass one of these tests,
it gets removed or rewritten:

1. Does it make the offer clearer?
2. Does it increase trust?
3. Does it reduce uncertainty?
4. Does it make the buyer feel understood?
5. Does it explain the value?
6. Does it make the next action easier?
7. Does it differentiate the brand?
8. Does it reduce perceived risk?

**Current section purpose table:**

| Section | Job |
|---|---|
| Hero | Make offer obvious in 5 sec. One CTA. |
| LogoSlider | Trust ramp (ecosystem logos). |
| StaticProofStrip | Hard proof (60K / 31K / 6×). |
| Connector | Bridge proof → mentor. |
| AuthorityMentor | Human authority (founder + team). |
| TestimonialsMarquee | Outcome stories. Discord mock + quotes. |
| Pricing | Decision system, not feature dump. |
| ProcessSection | Answer "what happens next?". |
| Server X-Ray | Fallback for "not sure". |
| BentoPerksSection | What ships with every plan. |
| GuaranteeSection | Reduce purchase risk. |
| FAQSection | Remove objections (chip-filtered). |
| Final CTA | Restate decision + secondary lower-intent. |

---

## 10. Buyer doubt mapping

Each page section should answer one or more of these doubts:

| Doubt | Section answering it |
|---|---|
| Is this for someone like me? | Hero subhead + Pricing best-for |
| Is this worth the price? | Pricing outcome subline + X-Ray €49 |
| Will this actually solve my problem? | Process section + Testimonials |
| What happens after I click? | ProcessSection (4-step) |
| Why should I trust this brand? | StaticProofStrip + AuthorityMentor |
| Is there a better option? | DecisionTable + ComparisonTable |
| Am I too early/advanced? | Builder tier copy + FAQ "What plan should I choose" |
| What if it doesn't work? | GuaranteeSection + FAQ refunds chip |

If a future change introduces a section that answers none of these,
it's filler — kill it.

---

## 11. Component rules

- **File size:** 200-400 lines typical, 800 max.
- **No path picker (Server Owner / Developer).** Killed because card
  copy now does the segmenting.
- **No "Get Started" CTA anywhere.**
- **No Lottie inside Pricing cards** (heavy + redundant). Use Lucide
  + accent color for tier icons.
- **No "Project Partner Seat".** Buyers add seats inside checkout.
- **No "Mystery Newsletter".** Footer subscription uses `Builder
  digest` / `Subscribe`.
- **Currency picker** lives on `/pricing` only. Never in the landing
  header. Header retains `LocaleSwitcher`.

---

## 12. Pre-launch checklist

Before merging changes that touch the landing:

- [ ] Read out loud — does the copy embarrass you?
- [ ] Screenshot at 1440px, 768px, 390px. No horizontal overflow.
- [ ] No em-dashes in user-facing strings: `grep "—" src/components/about/`
- [ ] No "Get Started", "Unlock", "Mystery": `grep -rE "(Get Started|Unlock|Mystery)" src/components src/messages`
- [ ] Pricing tier badge text matches design.md §8
- [ ] Decision table renders + collapses correctly
- [ ] All CTAs have hover motion (transform/opacity only)
- [ ] Console.log of `prefers-reduced-motion: reduce` confirms motion stops
- [ ] OG metadata updated if hero copy changed
- [ ] FAQ chips filter correctly (Plans / Onboarding / Refunds / Help / Stack)

If any check fails, fix before shipping.

---

_Last updated: 2026-05-26._
_Source-of-truth file. Override CLAUDE.md when conflicts._

