# Blog OS reference spec (extracted from a local prototype)

# Blog OS — Faithful Design Spec for Reimplementation
Source: local FiveM Coach "Blog OS" prototype (React/Babel single-page, CSS in `css/system.css`, `css/article.css`, `css/editor.css`). Target: Next.js App Router, electric-blue accent `oklch(0.64 0.18 243)`, dark-default, Geist UI font.

---

## 1. TOKEN SYSTEM (`css/system.css` lines 1–95)

### 1.1 Accent mechanism — THE core trick
The entire accent system derives from **one hue variable**: `--accent-h` (reference default `268`, set as inline style on `<html>` by the app shell: `html.style.setProperty("--accent-h", String(hue))`). Every accent token is an `oklch(L C var(--accent-h))` recipe, so changing one number rethemes the whole app:

| Token | Light value | Dark value (`html[data-theme="dark"]`) | Use |
|---|---|---|---|
| `--accent-h` | `268` | (inherited) | single hue knob |
| `--accent` | `oklch(0.51 0.19 h)` | `oklch(0.66 0.16 h)` | primary buttons, links, active states, progress, beams |
| `--accent-strong` | `oklch(0.44 0.2 h)` | `oklch(0.72 0.17 h)` | primary button hover (darker in light, LIGHTER in dark) |
| `--accent-soft` | `oklch(0.95 0.035 h)` | `oklch(0.3 0.07 h)` | active nav bg, focus ring, badge bg, selection |
| `--accent-softer` | `oklch(0.975 0.018 h)` | `oklch(0.245 0.04 h)` | stat-callout bg, icon-chip bg |
| `--accent-ink` | `oklch(0.99 0.005 h)` | `oklch(0.17 0.03 h)` | text ON accent fills |
| `--accent-glow` | `oklch(0.65 0.17 h / 0.35)` | (inherited) | shimmer CTA shadow |

Two dark-mode compensation rules exist for legibility: `html[data-theme="dark"] .badge.accent { color: oklch(0.85 0.08 h) }` and `.side-item[data-active="true"] { color: oklch(0.87 0.07 h) }`.

### 1.2 Neutrals (both themes are near-neutral with a faint cool cast, hue ~265–268)

| Token | Light | Dark | Role |
|---|---|---|---|
| `--bg` | `oklch(0.972 0.004 265)` | `oklch(0.165 0.012 268)` | app/page background |
| `--bg-deep` | `oklch(0.955 0.005 265)` | `oklch(0.14 0.012 268)` | inset wells (seg track, code pre, suggestion rows) |
| `--panel` | `#ffffff` | `oklch(0.205 0.014 268)` | cards, sidebar, topbar, modals |
| `--panel-2` | `oklch(0.985 0.003 265)` | `oklch(0.23 0.015 268)` | table thead, newsletter block bg |
| `--ink` | `oklch(0.22 0.018 268)` | `oklch(0.93 0.008 268)` | primary text |
| `--ink-2` | `oklch(0.38 0.02 266)` | `oklch(0.8 0.012 266)` | secondary text, nav items |
| `--muted` | `oklch(0.52 0.022 265)` | `oklch(0.62 0.018 265)` | meta text, labels |
| `--faint` | `oklch(0.68 0.018 265)` | `oklch(0.5 0.015 265)` | placeholders, tertiary |
| `--border` | `oklch(0.905 0.008 265)` | `oklch(0.3 0.015 265)` | standard 1px borders |
| `--border-soft` | `oklch(0.935 0.006 265)` | `oklch(0.265 0.014 265)` | row dividers, card-head dividers |
| `--hover` | `oklch(0.965 0.006 265)` | `oklch(0.245 0.015 265)` | hover fills (rows, ghost buttons, nav) |

### 1.3 Status colors (fixed hues, NOT accent-derived)

| Token | Light | Dark | Soft (light) | Soft (dark) |
|---|---|---|---|---|
| `--ok` (160 green) | `oklch(0.58 0.14 160)` | `oklch(0.7 0.13 160)` | `oklch(0.95 0.045 160)` | `oklch(0.28 0.05 160)` |
| `--warn` (75–85 amber) | `oklch(0.62 0.13 75)` | `oklch(0.74 0.12 80)` | `oklch(0.96 0.05 85)` | `oklch(0.29 0.05 85)` |
| `--bad` (25 red) | `oklch(0.56 0.17 25)` | `oklch(0.68 0.16 25)` | `oklch(0.95 0.035 25)` | `oklch(0.28 0.05 25)` |
| `--info` (230 blue) | `oklch(0.56 0.13 230)` | `oklch(0.7 0.12 230)` | `oklch(0.95 0.035 230)` | `oklch(0.28 0.05 230)` |
| `--neutral-soft` | `oklch(0.945 0.006 265)` | `oklch(0.27 0.012 265)` | neutral badge/track bg |

### 1.4 Radii, shadows, fonts

```
--r-lg: 14px;  --r-md: 10px;  --r-sm: 8px;  --r-xs: 6px;
/* larger one-off radii used inline: 18px (pricing/magnet blocks), 20px (featured card), 22px (newsletter beam card), 99px (pills) */

--shadow-1: 0 1px 2px oklch(0.2 0.02 268 / 0.05), 0 1px 1px oklch(0.2 0.02 268 / 0.03);   /* cards */
--shadow-2: 0 2px 6px oklch(0.2 0.02 268 / 0.06), 0 8px 24px -12px oklch(0.2 0.02 268 / 0.12);  /* editor canvas, dropdowns */
--shadow-3: 0 4px 12px oklch(0.2 0.02 268 / 0.08), 0 24px 48px -16px oklch(0.2 0.02 268 / 0.22); /* modals, dock, hover-lift */
/* dark: shadow-1 = 0 1px 2px black/0.3 ; shadow-2 = 0 2px 8px black/0.35 ; shadow-3 = 0 8px 32px black/0.5 */

--sans: "Instrument Sans", "Helvetica Neue", Helvetica, sans-serif;   /* ALL UI */
--serif: "Source Serif 4", Georgia, serif;                            /* article body ONLY */
--mono: "JetBrains Mono", ui-monospace, monospace;                    /* slugs, keywords, kbd, JSON */
```

Body base: `font-size: 14px; line-height: 1.5; -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility`. Headings: `font-weight: 600; letter-spacing: -0.01em; text-wrap: pretty`. `::selection { background: var(--accent-soft) }`.

### 1.5 Density / motion / theme toggles (data attributes on `<html>`)
```
--row-h: 52px; --pad: 24px; --speed: 1;
html[data-density="compact"]  { --row-h: 42px; --pad: 18px; }
html[data-motion="off"] *     { animation: none !important; transition: none !important; }
html[data-theme="dark"]       { ...token overrides above... }
```
All looping animations divide by `--speed` (`calc(3.2s / var(--speed))` etc.) so one var can globally slow/speed motion. The `.bf` blur-fade is wrapped in `@media (prefers-reduced-motion: no-preference)` AND force-disabled under `data-motion="off"`.

### 1.6 Component primitives (reuse verbatim)
- **`.btn`**: 34px h, 13px/500, `--r-sm`, panel bg + border; hover = `--hover` bg + `--faint` border; `:active { translateY(1px) }`; transitions `.14s` on background/border/color/shadow/transform. Variants: `.primary` (accent fill, accent-ink text, tiny accent shadow, hover → `--accent-strong`), `.ghost` (transparent, ink-2 → hover fill), `.danger` (text `--bad`), `.sm` 28px/12px/`--r-xs`, `.lg` 42px/14px/`--r-md`, `.icon` square.
- **`.btn-shimmer`** (public CTAs): 48px h, radius 12, accent fill, `inset 0 1px 0 white/0.18` top bevel + glow shadow; hover lifts `-1px` and deepens glow; `::after` is a 115° white streak that sweeps left→right on a 3.2s loop (`@keyframes shimmer`, idle 55% of cycle).
- **`.badge`**: 21px pill, 11px/600, `--neutral-soft`/`--ink-2` default; `.dot` 5px currentColor; tone classes `.ok .warn .bad .info .accent .outline`.
- **`.card`**: panel bg, `--border`, `--r-lg`, `--shadow-1`. `.card-head`: flex 16px×pad, bottom `--border-soft`; `.card-title` 13.5px/600; `.card-sub` 12px muted.
- **Inputs**: 34px h, panel bg, `--r-sm`, 13px; focus = accent border + `0 0 0 3px var(--accent-soft)` ring. `.field > label` 12px/600 ink-2, with optional `.hint` (11px muted) and `.char-count` (tabular-nums, `.over` → `--bad`).
- **`.switch`**: 34×20 pill, border-bg → accent when on, 16px white knob translates 14px, `.15s`.
- **`.seg`** segmented control: `--bg-deep` track + border, 2px pad, 26px buttons 12px/500; active = panel bg + shadow-1 + 600.
- **`.table`**: th 11px/600 uppercase `.06em` muted on `--panel-2`; td height `var(--row-h)`, `--border-soft` row dividers; `tbody tr:hover { background: var(--hover) }`; `.num { font-variant-numeric: tabular-nums }`.
- **`.progress`**: 5px pill, accent fill, `width .4s cubic-bezier(.3,.7,.3,1)`.
- **`.kbd`**: mono 10.5px, neutral-soft bg, 1px border with 2px bottom (keycap look).
- **`.avatar`**: circle, initials, white 700 text, per-author bg color.
- **Toast**: fixed bottom-center, `--ink` bg / `--bg` text inversion, radius 10, shadow-3, slide-up `.25s cubic-bezier(.2,.7,.3,1.2)`, auto-dismiss 2400ms, check icon.
- **Modal**: overlay `oklch(0.15 0.01 268 / 0.45)` + fade `.18s`; modal 520px (or custom), `--r-lg`, shadow-3, enters `translateY(10px) scale(.985)` over `.22s`.
- **Grid utilities**: `.g2/.g3/.g4/.g6`, `.g-main` (1.6fr/1fr), `.g-side` (330px/1fr), `.g-schema` (300px/1fr); collapse at 1200/1100/680px.

### 1.7 Magic-UI-style effects (all CSS, all accent-hue-driven)
- **`.beam`** border beam: `::before` with `inset:-1px; padding:1.5px`, conic-gradient `transparent 0 70% → accent 82% → oklch(0.8 0.1 h) 88% → transparent 96%`, masked to border ring via `mask-composite: exclude`, rotates via `@property --beam-angle` 6s linear. Used on: newsletter band, pricing block, final article CTA.
- **`.gradient-text`**: 90° gradient `accent → h−45 → h+40 → accent`, 250% size, pans 7s. Used once in the home hero on "real business".
- **`.bf` blur-fade**: initial `opacity:0; blur(6px); translateY(14px)` → `.in` over `.6s` (transform uses `cubic-bezier(.2,.7,.3,1)`). Driven by `BlurFade` component (IntersectionObserver threshold 0.12, optional stagger `delay`, fires once).
- **`.marquee`**: edge-masked overflow, track `translateX(-50% − 8px)` 42s linear, **pause on hover**.
- **`.aurora`**: `::before inset:-40%` with 3 radial-gradients at hue `h`, `h−60`, `h+50` (alphas 0.16/0.13/0.11), drifting 18s alternate. Used behind home hero and article header.
- **`.magic-card`**: hover `translateY(-3px)` + shadow-3 + `--faint` border, `.22s cubic-bezier(.2,.7,.3,1)`.
- **`.dock`** (editor): frosted pill `oklch(from var(--panel) l c h / 0.85)` + `blur(14px)`, radius 16, shadow-3; 40px icon buttons that hover `translateY(-5px) scale(1.12)` with springy `cubic-bezier(.2,.7,.3,1.4)` + dark tooltip above.
- **`.glass`**: `panel/0.78 + blur(16px) saturate(1.3)`.

### 1.8 Tweaks panel (`lib/tweaks-panel.jsx` + `js/app.jsx`)
Dev-time floating panel (own isolated style system, frosted cream glass) exposing exactly: **Accent** (4 curated swatches mapped to hues: Indigo 268, Logo cyan 225, Emerald 165, Amber 70 — stored as `accentHue` number), **Dark mode** toggle, **Density** radio (comfortable/compact), **Motion effects** toggle. App shell applies them as `data-theme`, `data-density`, `data-motion`, and `--accent-h` on `<html>`. **Port the concept** (user-facing appearance settings writing data-attrs + one hue var), not the panel chrome.

---

## 2. PUBLIC HOME (`js/public-home.jsx`, `.pub*` CSS)

Page container `.pub`: `--bg`, min-height 100vh, sans. Content width `.pub-wrap`: **max-width 1180px**, 24px side padding.

### 2.1 Sticky nav (`.pub-nav`)
- 62px tall, sticky top, z-100, bottom border, **frosted**: `oklch(from var(--bg) l c h / 0.85)` + `backdrop-filter: blur(14px)`.
- Padding trick centers content without a wrapper: `padding: 0 max(24px, calc(50vw - 590px))` (590 = 1180/2).
- Left: 28px rounded logo + brand wordmark (15px, −0.01em). Center links (Blog / Playbooks / Coaching / About): 13.5px/500 ink-2, 7×11px padding, radius 8, hover = `--hover` bg + ink. Hidden under 900px.
- Right: search pill (190px, faint text "Search articles…", `/` kbd hint), **pill-radius primary button "Get the newsletter"** (`borderRadius: 99`), small ghost Admin button.

### 2.2 Hero (aurora header)
`<header class="aurora">` with bottom border; inner pad `64px 24px 56px`. Centered intro (max 660px, 52px below):
- Kicker: `.badge.accent` 24px tall — "The game server business blog".
- H1: **46px / 760 / −0.035em / 1.08**, one phrase wrapped in `.gradient-text` ("Turn your server into a *real business*").
- Dek: 17px muted, 1.6.
All hero pieces wrapped in `BlurFade` (intro, then featured card at `delay={120}`).

### 2.3 Featured article card (`.feat-grid`)
One `.card.magic-card` with `borderRadius: 20; overflow: hidden; cursor: pointer`, two-column grid `1.15fr 1fr` (stacks ≤860px): cover image (16/10, square corners) | content column padded `34px 38px`, vertically centered, gap 14:
- Meta row 12.5px: `Featured` accent badge + category name in **category color at 650** + `· {read} min read` muted.
- Title 27px/730/−0.025em/1.2; excerpt 14.5px muted/1.65; byline row: `AuthorChip` (avatar+name) `· Updated {date}`.

### 2.4 Trending strip
"Trending this week" h2 (21px/−0.02em), then `.grid.g4` gap 18 of 4 horizontal cards: huge rank numeral (30px/800/−0.04em) rendered **hollow** — `color: var(--accent-soft)` + `WebkitTextStroke: 1.2px var(--accent)` — beside a 14px/1.35 title and `{fmt(views)} reads` meta. Sorted by views desc, top 4 published.

### 2.5 Category filter + latest grid
- Header row: "Latest articles" h2 left; right-aligned wrap of `.cat-tab` pills: 32px tall, radius 99, panel bg + border, 13px/500 ink-2; hover = `--faint` border; **active = inverted `--ink` bg / `--bg` text / 600** (not accent!). "All" + one tab per category. Filtering is client state; only `status === "published"` articles show.
- Grid `.g3`, gap `32px 26px`, each card in `BlurFade` with stagger `min(i*60, 240)ms`.
- Empty state: centered tip "Nothing published in this category yet." spanning all columns.

### 2.6 Post card anatomy (`.post-card` — a `<button>`, no card chrome)
Column, gap 13, transparent, left-aligned:
1. **Cover** in `.cover-zoom` (overflow hidden, `--r-lg`): image scales `1.04` on card hover over `.5s cubic-bezier(.2,.7,.3,1)`. Ratio 16/10 (16/9 for `big`).
2. Meta row 12px muted: category name (category color, 650) `·` `{read} min read`.
3. Title h3 **18px/680/−0.018em/1.32** (22px when big); **whole-card hover turns title `--accent`** (`.14s`).
4. Excerpt `.ex`: 13.5px/1.6 muted, **2-line clamp**.
5. Byline: 22px AuthorChip (12px name, ink-2) `·` publish date.

### 2.7 Proof marquee + newsletter band + footer
- Centered h2 "Server owners who run our playbooks", then `TestimonialMarquee`: duplicated array in `.marquee-track`, 280px cards (13px quote in curly quotes, 22px accent avatar with initials, 11.5px `**name** · role` line).
- **Newsletter band**: `.beam` card (radius 22, panel, border, `52px 24px` pad, shadow-2, centered, max 520 inner): accent badge "Weekly · 6,800+ subscribers", h2 30px/750/−0.028em "The Server Owner's Brief", 14.5px muted pitch ("One monetization tactic, one store teardown, and one retention idea — every Tuesday. No fluff, no spam."), then `NewsletterInline`: email input (46px, radius 12) + `.btn-shimmer` "Subscribe"; success state swaps the form for an `.ok` badge "You're in — see you Tuesday."
- **Footer**: panel bg, top border, `margin-top: 80; padding: 44px 0 60px`. Left brand block (logo 24 + name + 300px tagline tip). Right: three link columns (Topics = first 4 categories / Company / Follow), 12.5px headers + muted links. Bottom line 11.5px faint: `© 2026 FiveM Coach · RSS · Sitemap · Privacy`. No pagination anywhere — single filtered grid.

**Copy voice**: outcome-first, numerate, zero hype filler ("from coaches who've run servers past $10k/month", "No fluff, no spam"). Meta separators are always interpunct `·`.

---

## 3. ARTICLE PAGE (`js/public-article.jsx`, `css/article.css`)

### 3.1 Layout grid
`.art-grid`: `200px minmax(0, 712px) 200px`, gap 36, max-width 1180, `margin: 52px auto 0`, `align-items: start`. Left = TOC rail, center = article, right = empty `.art-spacer` (keeps the measure centered). ≤1040px: single 712px centered column, rail+spacer hidden. The whole page is one scroll container (`height: 100vh; overflow-y: auto` on `.pub`) — relevant because progress/TOC listen to it.

### 3.2 Reading progress
`.read-progress`: fixed 3px bar at the very top (above the nav, z-200); inner accent div with `width = scrollTop / (scrollHeight − clientHeight) * 100%`, updated in a passive scroll listener (no transition — width tracks scroll directly).

### 3.3 Article header (aurora, centered)
- Meta row: accent badge with category ("Monetization") + muted "Pillar guide · {read} min read".
- **H1: 44px / 770 / −0.033em / 1.1** (sans).
- Dek: article excerpt, 18px muted/1.6, max-width 580 centered.
- Byline row 13px muted: AuthorChip `·` `Published {date}` `·` `Updated {date}`.
- Cover: max-width **920px** (wider than the 712px text measure — a deliberate breakout), ratio 16/7, radius 18, `margin: 36px auto 0`.

### 3.4 Body typography (`.article-body`) — the serif reading core
```
font-family: var(--serif);            /* Source Serif 4 */
font-size: 18.5px; line-height: 1.78; letter-spacing: 0.001em; color: var(--ink);
p   { margin: 0 0 1.45em; text-wrap: pretty; }
h2  { font-family: var(--sans); 27px / 700 / −0.022em / 1.25; margin: 2em 0 0.75em; }   /* headings flip to sans */
h3  { sans; 20px / 650 / −0.015em; margin: 1.6em 0 0.6em; }
a   { color: var(--accent); underline 1px thick, text-underline-offset 3px; }
b,strong { font-weight: 600; }
```
Measure: 712px ÷ 18.5px ≈ 65–70ch. **Every conversion/UI block inside the body resets to `font-family: var(--sans)`** — the serif is for prose only.

### 3.5 Table of contents (`.toc-rail`)
- `position: sticky; top: 96px`, width 200, right-aligned in the left column; label "On this page" in `.insp-title` style (11px/700 uppercase muted).
- Built from `ARTICLE_BODY.filter(b => b.type === "h2")` (each h2 block has an `id`).
- Links: 13px muted, `padding: 5px 0 5px 14px`, **2px left border** `--border`; hover → ink; **active → accent text + accent border + 600**.
- Scrollspy: on scroll, the last heading whose `getBoundingClientRect().top < 180` becomes active. Click = `scrollTo(node.offsetTop − 90, smooth)`.
- Below TOC: "Share" mini-section — three small icon buttons (share / link / mail) with aria-labels.

### 3.6 Content blocks (`blocks-render.jsx` switch — implement ALL of these)
Every block renders inside `BlurFade` on the public page (scroll-in entrance).

| `type` | Render & exact styling |
|---|---|
| `h2` | `<h2 id={b.id}>` — anchor target for TOC |
| `p` | serif paragraph |
| `quote` | `.blk-quote`: `margin 2.2em 0; padding-left 26px; border-left 3px solid var(--accent)`; **24px/1.5/500 italic −0.01em** serif; curly quotes added in render (`“{text}”`); attribution `.who` on new line: sans 13px/600 muted, `— {who}` |
| `stat` | `.blk-stat`: `--accent-softer` bg + `--accent-soft` border, radius `--r-lg`, pad `26px 28px`, baseline flex gap 20, sans. `.big`: **52px/750/−0.04em accent**, rendered through `Ticker` (counts up cubic-ease-out 1100ms when 40% visible; instantly final under `data-motion="off"`). `.lab`: 14.5px/1.55 ink-2, max 46ch |
| `callout` | `.blk-callout.{info\|warn\|ok}`: tone-soft bg + tone-color border at 25% alpha (`oklch(from var(--info) l c h / 0.25)`), radius `--r-md`, pad `16px 18px`, flex gap 12, sans 14.5px/1.6. Alert icon in tone color. `.ttl`: 13px/700 uppercase .05em in tone color |
| `steps` | `.blk-steps`: vertical timeline, sans. Each `.step`: flex gap 16, `padding-bottom: 22px`, connector = absolute 2px `--border` line from `top:30px` to `bottom:4px` at `left:13px` (hidden on last). `.n`: 28px accent circle, accent-ink, 13px/700 number. `.t` 15.5px/650; `.d` 14px ink-2/1.6 |
| `pricing` | `PricingBlock` — `.blk-pricing.beam`: radius 18, panel, border, pad 30, shadow-2, **rotating border beam**. Centered header: accent badge "Recommended store structure", 22px h3, 13.5px muted sub. `.tiers`: 3-col grid gap 14 (1-col ≤900px). Each `.tier`: border, radius 13, pad 18; **`.hot` middle tier**: accent border + `--accent-softer` bg + floating `.flag` pill (absolute −9px top-center, accent bg, 10px/700 uppercase "Most popular"). `.nm` 13.5px/650; `.pr` 30px/750/−0.03em with `<small>` 12.5px muted period; feature `<ul>`: 12.5px ink-2, each li prefixed by a green `✓` (`::before`, `--ok`, 700) |
| `leadmagnet` | `LeadMagnetBlock` — `.blk-magnet`: radius 18, pad 28, **dark accent gradient** `linear-gradient(135deg, oklch(0.23 0.04 h), oklch(0.3 0.08 h))`, near-white text, 2-col grid `1.3fr 1fr` gap 26 (stacks ≤900px). Left: translucent white badge "Free download" + h4 21px/700 + `.sub` 13.5px at 0.85 opacity. Right form: name + email inputs (42px, radius 10, `white/0.1` bg, `white/0.22` border, `white/0.55` placeholder, focus border `white/0.6`); **white shimmer button** (white bg, dark-accent text); `.consent` checkbox row 11px at 0.65 opacity ("I agree to receive the download and occasional coaching emails. Unsubscribe anytime."). Success state: centered ✓ + "Check your inbox" + echo of the entered email |
| `faq` | `.blk-faq`: bordered rounded container, native `<details>` rows separated by `--border-soft` (first open by default). `<summary>`: 15px/600, pad `16px 20px`, hover `--hover`; `::after` is a "+" (19px/400 muted) that **rotates 45°** when open (`.2s`). Answer `.a`: 14.5px/1.65 ink-2, max 62ch |

`blockLabel()` map (use for editor chips/labels): h2→"Heading 2", p→"Rich text", quote→"Pull quote", stat→"Statistic", callout→"Callout", steps→"Steps", pricing→"Pricing CTA", leadmagnet→"Lead magnet", faq→"FAQ accordion".

The fuller `BLOCK_LIBRARY` catalog (data.js) declares 30 block types across 4 groups (Structure / Editorial / Conversion / Proof & Layout — incl. image, gallery, video, code, timeline, before/after, comparison table, pros/cons, sticky CTA, exit intent, banner, bento, testimonials, logos, case study, related, author bio, share). Only the 9 above have renderers; the rest are roadmap — spec them as library entries with name/desc/icon and add renderers incrementally.

### 3.7 After-body furniture
- **Author bio card**: `.card` margin-top 56, pad 26, sans, flex gap 18: 56px avatar (author color, 20px initials); "WRITTEN BY" eyebrow (12px/600 uppercase .05em muted); 17px/700 name + `· {role}` (13px/500 muted); 13.5px/1.6 ink-2 bio. (E-E-A-T block.)
- **Related — "Read this next"**: full-width `.pub-wrap` section, h2 21px, `.g3` gap 26 of `PostCard`s wrapped in `.card.magic-card` (padded-0, overflow hidden) so they hover-lift.
- **Final newsletter CTA**: `.blk-newsletter.beam` (radius 18, `--panel-2`, border, pad 26, centered) inside the 712px wrap: h3 23px "Want the next playbook in your inbox?", muted sub with subscriber count, `NewsletterInline`.
- **Sticky CTA bar** (`.sticky-cta`): fixed bottom, z-90, frosted `panel/0.88 + blur(14px)`, top border, `padding: 12px 24px`, centered flex gap 18. Hidden via `transform: translateY(110%)`; `.show` slides in over `.35s cubic-bezier(.2,.7,.3,1)`. **Show logic: `scrollTop > 900 && scrollTop < scrollHeight − clientHeight − 700`** (mid-article only — never over the footer/CTA zone). Content: 13.5px "**Free download:** the Server Revenue Calculator used in this guide." + pill primary button that smooth-scrolls to the in-article `.blk-magnet` (offset −120).

---

## 4. DASHBOARD / CMS — the admin the owner wants cloned

### 4.1 Shell (`.shell`, app.jsx)
`grid-template-columns: 232px 1fr; height: 100vh; overflow: hidden` — sidebar + main, each pane scrolls internally.
- **Sidebar** (panel bg, right border): brand row (30px logo, 14px/700 name, 10.5px muted plan line "Blog OS · Pro plan"); a **full-width primary "New article" button directly under the brand** (primary action always one click away); grouped nav with `.side-label` eyebrows (10.5px/700 uppercase .08em faint) — Workspace (Dashboard, Articles ⑨, Editor), Growth (SEO Center ⑤, Blocks Library, Leads, Analytics), Manage (Categories & Tags, Authors, Settings). `.side-item`: 33px, 13px/500 ink-2, radius `--r-sm`; hover `--hover`; **active = `--accent-soft` bg + accent text + 600**; optional right-aligned `.count` pill (11px/600, neutral-soft; active variant `white/0.5` light / `black/0.25` dark). Bottom (margin-top auto): dashed-border "View live blog" item with external icon — the admin↔public bridge.
- **Topbar**: 54px, panel, bottom border: breadcrumb (`Brand › Page` 13px, current segment bold ink; editor appends truncated article title), right cluster = 250px search pill with `⌘K` kbd (hidden <1100px), theme-toggle ghost icon button (sun/moon), 30px user avatar.
- **Content**: `.content` scrolls with `var(--pad)` padding; `.content-inner` max-width **1240px** (1320 for SEO/Analytics, 980 for Settings), column-gap `--pad`.

### 4.2 Dashboard (`dashboard.jsx`)
Order top→bottom:
1. **Greeting header**: `.page-title` 19px/650 "Good morning, Marcus" + `.page-sub` with an inline bold metric ("Your blog drove **528 leads** in the last 30 days — up 11% from May."); right primary "New article".
2. **KPI row** `.g4` of `KpiCard`: 12px/600 muted label + right delta (`▲ 13.2%` in `--ok` / `▼` in `--bad`, 11.5px); **26px/700/−0.03em Ticker value** baseline-aligned with a 72×26 accent `Sparkline` (gradient area fill 0.22→0, 1.8px line); 11.5px muted note. KPIs: Organic traffic/mo, Leads captured/mo, Newsletter subscribers, Visitor→lead rate.
3. **Mini-stat row** `.g4`: compact cards (12×16 pad) — 32px accent-softer icon chip + 18px/700 number + 11.5px label (Total articles / Published / Drafts / Scheduled).
4. **`.g-main` row A**: *Organic traffic* card (card-head w/ title+sub and `+422% YoY` ok-badge; 660×190 SVG area chart: dashed `--border-soft` gridlines at 25/50/75%, accent gradient fill, 2.4px accent line, end-point dot only, 10px faint month labels) | *Recommended next actions* card (accent badge count; 4 rows: 26px tone-soft icon chip [warn/accent/info/ok] + 12.5px/600 title + 11.5px muted sub describing the *reason with numbers*; row hover `--hover`, each navigates to the fixing surface). This "next actions" inbox is the heart of the dashboard feel — prescriptive, quantified, actionable.
5. **`.g-main` row B**: *Top performing articles* table (Article [title 600 + category·read-time sub] / Views / Leads / CVR / **SEO as 30px `ScoreRing`**; rows clickable → editor; ghost "Full analytics ›" in head) | stacked *SEO warnings* card (`CheckItem` rows: 18px round state chip pass/warn/fail in ok/warn/bad soft+color, 12.5px text + 11.5px muted detail; "SEO Center ›" link) and *Recent edits* card (22px avatar + 12.5px/600 title + 11px muted "what · when", soft dividers).

`ScoreRing` (used everywhere for SEO): SVG donut, color thresholds **≥80 ok / ≥60 warn / else bad**, animated `stroke-dashoffset .7s cubic-bezier(.3,.7,.3,1)`, centered tabular number.

### 4.3 Articles list (`articles.jsx`)
- Header: title + sub ("4 live · 2 drafts · 1 scheduled") + primary New article.
- Filter row: `Seg` of status tabs **with live counts in labels** (All 9 / Published / Drafts / Scheduled / Needs SEO / Archived) + right icon-prefixed search input (260px) + sort select (Last edited / Most views / SEO score / Conversion).
- Table (min-width 1080 inside `.table-scroll`): **Article** (52px cover thumb + 600 title [click→editor] + sub-row: category in its color · read time · `#tags`), **Status** (`StatusBadge`: published→ok, draft→neutral, scheduled→info, needs-seo→warn, archived→outline), **Author** chip, **Keyword** (mono 11.5px), **SEO** ScoreRing, **Views/Leads/CVR** (tabular, `—` when zero), **Edited** (relative time), and a hover-actions cell: ghost icon buttons Edit / Preview / More. "More" opens an anchored card dropdown (180px, shadow-3): Duplicate, Publish now ⟷ Unpublish (status-dependent), Schedule…, Archive — every action fires a toast.
- Companion pages: **Taxonomy** (categories table with color dots, mono `/blog/{slug}` paths, counts, "Featured group" accent badge; tag chips with remove ✕ + add form; "Featured article groups" card) and **Authors** (`.g3` of magic-cards: 44px avatar, name/role, bio, divider, article count + "Person schema" ok-badge).

### 4.4 Editor (`editor.jsx`, `css/editor.css`) — the flagship surface
**Three-column grid: `264px | 1fr | 296px`** (`.ed`), full height. ≤1280px drops the inspector; ≤960px drops the rail too.

**Left rail** — 4 underline tabs (40px, 11.5px/600; active = accent text + 2px accent underline):
- *Outline*: "Title & cover" item + one `.outline-item` per h2 (tiny "H2" prefix 9.5px faint; active = accent-soft bg); below: **Content score** (44px ScoreRing 86 + "2,840 words · 14 min read / Reading level: 8th grade ✓") and **Version history** (history icon, note 600, "when · initials" muted — Autosave / Added FAQ block / SEO pass / Republished).
- *Blocks*: grouped `blocklib-item` cards (first 4 per group): 28px accent-softer icon chip, 12px/600 name, 10.5px muted desc; hover = accent border + lift −1px; `cursor: grab`; click inserts at end.
- *SEO*: 44px ScoreRing 92 + verdict line ("Excellent — top 5% of your articles"), then `CheckItem` list (title keyword position, meta length, H2 structure, keyword density, internal links, FAQ schema, alt text).
- *Funnel* ← signature feature: ScoreRing 78 + "Good — 2 improvements found", then **conversion checks**: intro hook, explicit pain point, mid-article CTA present, social proof, final CTA strength, lead-capture option, related links, offer/topic match — each with evidence detail text.

**Center canvas zone** (scrolls): status bar row (StatusBadge + "✓ Saved just now · v24" autosave indicator + right: device `Seg` Desktop/Tablet/Mobile + Preview btn + primary "Update"). The **canvas** `.ed-canvas` is a floating page: panel bg, border, `--r-lg`, shadow-2, max-width 840 (700 tablet / 408 mobile — animates via `max-width .35s`), padding `56px 64px`. Inside: editable title area (accent badge kicker; `contentEditable` H1 38px/750 sans [28px in mobile preview]; contentEditable 17px muted dek; byline row; cover 16/8 labeled "alt required") then `.article-body` of blocks.

**Block interaction model** (`.ed-block`):
- hover → `box-shadow: 0 0 0 1.5px var(--border)` outline; selected → `0 0 0 2px var(--accent)` + floating `.blk-tag` type label (top-left, −13px, accent bg, 9.5px/700 uppercase).
- hover/selected reveals `.blk-tools` (top-right −13px floating toolbar card): move up / move down / duplicate / delete (danger).
- **Drag & drop reorder**: HTML5 draggable; while dragging over a block, a 3px accent insertion line snaps to its top or bottom half (`.dragover-top/.dragover-bot` pseudo-elements); drop computes target index.
- Click empty canvas deselects.

**Bottom dock** (`.ed-dock-wrap`: sticky bottom 18px, centered, pointer-events trick): macOS-style frosted dock with 8 quick-insert icons — Text, Image, Pull quote, Statistic, Callout, Lead magnet, Pricing CTA, FAQ — each inserting a sensible default block (e.g. stat `{value: 42, suffix: "%", label: "Describe what this number means…"}`) + toast.

**Right inspector** (`.ed-inspector`, sections divided by `--border-soft`, `.insp-title` 11px/700 uppercase eyebrows):
- *Nothing selected* → article settings: Category/Author selects, Tags input; **SEO metadata** (SEO title with `54/60` char-count, meta description `151/160`, mono slug); **Schema toggles** (Article, FAQ (4 questions), Breadcrumb, Author Person); **Visibility** (Indexable, RSS, Members only).
- *Block selected* → per-type panel: text/h2/quote → B/I/U/S buttons + link/inline-code + Size S/M/L + Alignment segs; stat → value/suffix/label + animate-ticker toggle; callout → tone seg (Info/Warning/Success) + title; pricing → border-beam toggle, highlight-middle-tier toggle, CTA link + UTM tracking inputs (mono); leadmagnet → magnet select, form-type select (Download/Newsletter/Book a call/Request demo/Waitlist/Discount), phone-field/consent/UTM toggles, CRM webhook URL; steps/faq → item count tip + "Add item".
- Universal trailing sections for any block: **Spacing & style** (Top spacing S/M/L/XL, Background None/Tint/Card), **Animation** (Entrance: None/Blur fade/Rise + animate-once toggle), **Visibility rules** (Desktop/Mobile toggles + "Hide for subscribers" — on by default for leadmagnet).

### 4.5 SEO Center (`seo.jsx`)
Header + "Ping sitemap" button; `.g4` summary cards (Avg SEO score ring, Indexed pages "14 / 15", Open issues "5 critical / 9 warnings" badges, Broken links). Then `.g-side` (330px picker / detail):
- **Picker**: all articles **sorted worst-score-first**, each row = 30px ScoreRing + title + "keyword · status"; selected = accent-soft.
- **Detail card** with 4-tab `Seg`:
  - *Metadata*: left = SEO title (live char count, hint escalates: empty→red "Required — Google rewrites missing titles unpredictably", >60→amber "Will truncate", ok→green "Good length. Keyword near the front ✓"), meta description (same 3-state coaching, 160 cap), slug (auto-sanitized `lowercase/[^a-z0-9-]→-`), canonical URL, Indexable toggle (off shows red "noindex active" badge), Search-intent seg (Informational/Commercial/Transactional/Navigational), **keyword-density gauge** (tri-zone bar warn-soft/ok-soft/bad-soft with ink needle; "Too thin / Healthy zone / Stuffing risk"). Right = **live `SerpPreview`** (favicon chip, breadcrumb `fivemcoach.gg › blog › {slug}`, Google-blue `#1a0dab` 17px Arial title, date-prefixed snippet — updates as you type) + secondary-keyword chips + **internal-link suggestions** (article + suggested anchor text + Insert button).
  - *Social*: OG title/description/image + Twitter card fields with card-type seg; right = live `SocialPreview` (1200×630 cover, domain eyebrow, bold title, clamped desc).
  - *Content checks*: heading tree (H1/H2 indented, mono level chips, per-row ✓) + readability badges (8th-grade, avg sentence 16 words, passive 4%); right = `CheckItem` audit (title/meta/slug/dup-titles/alt-text/authority-links/broken-link-404/internal-link counts).
  - *Schema & JSON-LD*: schema toggles + datePublished/dateModified rows; right = **live JSON-LD `<pre>`** (mono 11px on `--bg-deep`, built from current field state, BlogPosting with author Person, publisher Organization, keywords, wordCount) + Copy button.

### 4.6 Leads (`leads.jsx`)
Header + "CRM webhook" / primary "Export CSV" (real client-side CSV blob download). `.g4` Ticker stat cards (Leads 30d / Newsletter signups / Magnet downloads / Calls booked ≈ pipeline value). Table filtered by a type `Seg` (All/Newsletter/Lead magnet/Book a call/Request demo/Claim discount): Contact (600 name + mono muted email), Type badge (call/demo→accent, newsletter→info, else ok), Magnet/offer, Source article (clamped), **Attribution** mono UTM (`google / organic`), Date, **Consent** (green check or warn "no consent" badge). Source attribution everywhere is the point.

### 4.7 Analytics (`analytics.jsx`)
Range `Seg` (7d/30d/90d/12m). `.g6` micro-KPIs (Views, Unique readers, Avg time, Scroll depth, CTA clicks, Form submissions — Ticker + green delta). `.g-main`: Search-performance card (card-head holds inline Impressions/Clicks/CTR/Avg-position stat cluster; same TrafficChart) | Traffic-sources card (`BarRow` progress bars with `label … val · pct%`). `.g2`: Top keywords table (mono keyword, **position badge: ≤3 ok / ≤10 info / else warn**, volume, clicks, ▲▼— trend) | Article performance table (12-mo `Sparkline` per row, colored `--bad` when declining) + "Needs attention" CheckItem card (specific, quantified diagnoses).

### 4.8 Blocks Library (`blocks.jsx`)
Group `Seg` filter; hero card with the live TestimonialMarquee ("Pauses on hover. Pure CSS — no layout shift, no jank."); `.g4` of magic-card tiles (34px accent-softer icon chip + group outline badge; name 13.5px/650 + desc; footer capability badges: "Live preview" ok / "Emits schema" info / "Tracks conversions" accent), staggered BlurFade. Click → Modal with live rendered preview (9 previewable types incl. a bento demo) + "Insert into article".

### 4.9 Settings (`leads.jsx` bottom)
`.g2`: **Brand** card (52px logo + replace, blog name, subtitle, **brand-accent swatch row** — 4 circular oklch swatches, current ringed with `--ink`, tip "Also adjustable live via the Tweaks panel", default author) | **SEO defaults** card (title template `{title} — FiveM Coach`, meta template, default OG image, custom domain, sitemap/RSS toggles, robots.txt mono preview). Full-width **Integrations** card: `.g2` rows (GA4 / Search Console / Newsletter / CRM webhook) — icon chip ok-soft when connected, name + detail, ok badge or Connect button.

---

## 5. CONTENT MODEL (`js/data.js`)

```ts
interface Author { id; name; role; initials; color /* oklch string */; bio; articles: number }
interface Category { id; name; slug; count: number; color /* oklch, drives card meta + dots */ }
type Tag = string;                      // flat list, lowercase
interface Article {
  id; title; slug;
  status: "published" | "draft" | "scheduled" | "needs-seo" | "archived";
  author: AuthorId; category: CategoryId; tags: Tag[];
  keyword: string; secondary: string[];                       // SEO targets
  intent: "Informational" | "Commercial" | "Transactional" | "Navigational";
  seo: number /* 0–100 */; read: number /* min */;
  views: number; leads: number; cvr: number /* % */;
  edited: string /* relative */; published: string; updated: string;  // "—" when n/a
  excerpt: string; cover: string; trend: number[12];          // 12-month sparkline
  metaTitle: string; metaDesc: string;                        // empty = SEO failure state
}
type Block =
  | { type: "h2"; id: string; text: string }                  // id feeds TOC anchors
  | { type: "p"; text: string }
  | { type: "quote"; text: string; who: string }
  | { type: "stat"; value: number; suffix: string; label: string }
  | { type: "callout"; tone: "info" | "warn" | "ok"; title: string; text: string }
  | { type: "steps"; items: { t: string; d: string }[] }
  | { type: "faq"; items: { q: string; a: string }[] }
  | { type: "pricing" } | { type: "leadmagnet" };             // config lives in inspector, not block data (extend with props when porting)
interface Lead { id; name; email; type: "Newsletter"|"Lead magnet"|"Book a call"|"Request demo"|"Claim discount";
  magnet: string /* "—" */; article: ArticleId; date; utm /* "source / medium" */; consent: boolean }
interface Keyword { kw; pos: number; vol: number; clicks: number; trend: "up"|"down"|"flat" }
interface BlockLibEntry { id; name; desc; icon }  // 4 groups × ~7 = 30 entries
// plus: TRAFFIC {months[12], organic[12], leads[12]}, SOURCES {name,pct,val}[],
// TESTIMONIALS {name,quote,who}[], SEO_CHECKS per-article {passed,warned,failed}, NAV_COUNTS
// helpers: fmt(n) → "48.2k" / "48k"; statusMeta(s) → {label, badgeClass}; byId() maps
```
An article body = `Block[]` (ordered). Status drives badge tone, list filters, and which lifecycle actions appear in row menus.

---

## 6. PORTING NOTES — Next.js App Router, electric blue, dark default

### 6.1 Accent swap (purple is banned)
- Keep the **hue-variable architecture verbatim** — it is the cleanest part of the system. Set `--accent-h: 243` as the new default (delete 268 everywhere, including tweak defaults and the Settings swatch row; remove Indigo from curated options).
- Target brand `oklch(0.64 0.18 243)` sits almost exactly on the reference **dark** accent formula (`oklch(0.66 0.16 h)`). Since the target is dark-default, you can pin the dark accent to the exact brand value: dark `--accent: oklch(0.64 0.18 243)`, and keep light mode's `oklch(0.51 0.19 243)` (a deeper electric blue that holds AA on white). All derived tokens (`-strong/-soft/-softer/-ink/-glow`) keep their L/C recipes — only the hue changes.
- Watch the **relative-hue effects**: `.gradient-text` uses `h−45` (≈198 cyan) and `h+40` (≈283 violet) — at hue 243 the `+40` stop drifts purple. Clamp or re-pick: use `h−45` and `h+25` (≈268 stays blue-violet… still risky) → safest is `calc(var(--accent-h) - 45)` and `calc(var(--accent-h) - 15)` so the gradient runs cyan→blue, never purple. Same audit for `.aurora` (`h−60`, `h+50` → make the second `h−20`) and `.beam`'s `oklch(0.8 0.1 h)` highlight (fine as-is).
- Category colors in seed data include `oklch(0.55 0.14 268)` and `oklch(0.56 0.15 330)` (purple/magenta) — replace the palette with allowed hues (e.g. 243 blue, 160 green, 60 amber, 230 cyan, 20 red-orange) and re-anchor author avatar colors similarly.

### 6.2 Dark-default
- Ship the dark token set as `:root` and the light set under `html[data-theme="light"]` (inverting the reference's structure). Add `color-scheme: dark`.
- Verify the handful of light-assuming literals: `.switch::after`/`.dock` knob `#fff` (fine), toast inversion (`--ink` bg/`--bg` text — works both ways), lead-magnet block (already a dark gradient — at hue 243 it becomes deep navy; keep), `SerpPreview`'s hardcoded `#1a0dab` Google blue (keep — it's a Google simulation, but give the preview card a forced-light surface), trending-number `WebkitTextStroke` (test contrast on dark).

### 6.3 Fonts
- UI: replace Instrument Sans with **Geist** (already global). Geist is slightly wider/looser — keep all the tight letter-spacings (−0.01 to −0.035em) and re-eye the 46/44px display sizes; weights map 1:1 (650/680/730/750/760/770 → use Geist variable axis or round to 600/700/800).
- Article body: **adopt Source Serif 4 via `next/font`** for `.article-body` prose exactly as specced (18.5px/1.78, 712px measure). Keep the serif-prose / sans-headings / sans-conversion-blocks split — it's the signature reading texture.
- Mono: Geist Mono is a fine substitute for JetBrains Mono (slugs, keywords, JSON-LD, kbd).

### 6.4 Keep verbatim
Token table & recipes; all component primitives (§1.6); the blur-fade/ticker/score-ring/sparkline behaviors; aurora/beam/shimmer/marquee/dock effects (audit hues per 6.1); `.pub-nav` frosted sticky pattern with the `max(24px, calc(50vw − 590px))` centering; post-card anatomy incl. cover-zoom and title-color hover; article grid 200/712/200 + scrollspy TOC (top<180 rule, −90 jump offset); sticky-CTA show window (900 / end−700); all 9 block renderers; editor selection/drag/dock/inspector model; SEO Center live-preview coaching copy (3-state hints); status/score color thresholds; density/motion data-attr switches; toast/modal motion curves.

### 6.5 Adapt for Next.js App Router
- **Routing**: window-state routes → real segments: `/(public)/` → `page.tsx` (home), `blog/[slug]/page.tsx` (article), `blog/category/[slug]`; `/(admin)/admin/...` → dashboard, articles, editor/[id], seo, blocks, leads, analytics, taxonomy, authors, settings. Admin shell = layout with sidebar/topbar; public layout = PubNav/PubFooter.
- **Server/client split**: public pages are RSC + static; `BlurFade`, `Ticker`, `ReadProgress`, TOC scrollspy, sticky CTA, marquee, forms = small client islands. Admin is mostly client. Replace scroll-container listeners with window scroll (or keep a scroll wrapper) — the prototype scrolls a div, not the window.
- **Theme/tweaks**: data-attrs set via a no-flash inline script + cookie; replace the Tweaks panel with a real appearance settings surface (accent within approved hues only, density, motion). `localStorage` route persistence → real URLs.
- **Per the owner's global rules**: shimmer/beam/marquee loops exceed the 200ms-transition rule's spirit — they animate transform/opacity/custom-property only (compositor-safe) and are gated by `data-motion`+`prefers-reduced-motion`, so keep them but preserve both gates; `transition: all .14s` on `.cat-tab` must be expanded to explicit properties; replace contentEditable title/dek with controlled inputs or a proper editor lib; the `Cover` striped placeholder → `next/image` with required alt (keep the placeholder for empty states); CSV export, JSON-LD, sitemap/robots become real route handlers/metadata API; SEO_QUICK/FUNNEL_CHECKS/VERSIONS hardcoded arrays → computed services; `pub-nav .links` hidden ≤900px needs a real mobile menu (the prototype just hides them); pricing/leadmagnet blocks need their inspector config promoted into block props (§5 note).
- **Data**: `window.DB` → DB schema mirroring §5 (statuses as a string-literal union, blocks as a discriminated union — Zod-validate at the editor boundary).

### 6.6 What makes it feel great (preserve these at all costs)
1. One-hue theming — the whole personality changes with one variable.
2. Numbers everywhere are **tabular, animated (Ticker), and color-coded** (ScoreRing thresholds, ▲▼ deltas).
3. Every admin warning is **prescriptive and quantified** ("Estimated −38% CTR on its 8.2k monthly impressions") with a one-click route to the fix.
4. Live previews beside every input (SERP, social card, JSON-LD, char-count coaching).
5. Conversion is a first-class editing concern (Funnel tab, conversion-tracking badges, lead attribution).
6. Motion is purposeful and centrally killable (`data-motion`, `--speed`, reduced-motion).
7. The serif/sans split: serif prose for reading, sans chrome for everything interactive.
