# FiveMCoach design system

> **Canonical visual contract derived from the rendered Landing V3.** The live landing page at `/` is the visual source of truth for FiveMCoach. This document records that implementation so retained public, authentication, checkout, classroom, member, account, billing, and administrative surfaces can be migrated consistently.

## Source-of-truth hierarchy

When two design values disagree, use this order:

1. The rendered Landing V3 at `/`, verified in light and dark mode at desktop and mobile widths.
2. The selectors and components that produce that rendering:
   - `src/app/[locale]/LandingPage.tsx`
   - `src/components/landing-v3/LandingV3.tsx`
   - `src/components/landing-v2/landing-v2.css`
   - `src/components/landing-v3/landing-v3.css`
   - `src/components/header.tsx`
3. This document, which must be updated whenever an intentional landing design change is approved.
4. Scoped marketing, authentication, checkout, member, classroom, and admin token aliases.

Scoped aliases such as `--fcm-*`, framework theme variables, Tailwind variables, and route-specific CSS are translations of the landing values. They must never become a competing visual source or silently change the landing. If an alias disagrees with the rendered landing, correct the alias and this document rather than redesigning the landing.

## Experience principle

FiveMCoach is light-first: a clean white canvas, clear black typography, cyan actions, restrained stone borders, and generous whitespace. Dark mode is an intentional warm near-black system, not an inversion. The product should feel calm, technically credible, and specific to a FiveM build. Typography carries the hierarchy; effects remain subordinate to the user’s current task.

Every surface must help a person answer:

1. Where am I?
2. What matters now?
3. What should I do next?
4. What happened after I acted?

## Brand foundations

### Core landing tokens

These values are the exact color foundation rendered by Landing V3.

| Token or role | Light | Dark | Usage |
| --- | --- | --- | --- |
| Canvas | `#ffffff` | `#0c0a09` | Page background |
| Card/surface | `#ffffff` | `#1c1917` | Cards, panels, menus |
| Muted surface | `#f5f5f4` | `#0c0a09` | Quiet groups and secondary regions |
| Raised/strong surface | `#ffffff` | `#44403c` | Selected and strongly separated regions |
| Border | `#e8e6e5` | `#37322f` | Landing hairlines and component separation |
| Strong border | `#d6d3d1` | `#44403c` | Selected or emphasized boundaries |
| Primary text | `#0c0a09` | `#ffffff` | Headings and primary UI |
| Secondary text | `#78716c` | `#d6d3d1` | Body and helper copy |
| Muted text | `#a8a29e` | `#d6d3d1` | Metadata and disabled copy |
| Sky wash | `#c1e1f7` | contextual | Hero wash and glass highlight |
| Action | `#3ba6f1` | `#3ba6f1` | Primary CTA, focus, active state |
| Action edge | `#3398e1` | `#3398e1` | CTA edge and linked emphasis |
| Action foreground | `#0c0a09` | `#0c0a09` | Text on cyan |

The floating navbar has its own rendered dark separation values: background `#171412`, muted surface `#2c2724`, border `#514943`, foreground `#ffffff`, and muted foreground `#e7e2dd`. These are navbar tokens, not replacements for the dark page canvas and card borders.

The hero is not represented by a single flat color token. In light mode it uses the landing’s blue cloud artwork and pale sky wash. In dark mode it uses the approved night treatment with stars/comets and a dark readability scrim. Do not approximate either mode with an unrelated flat gradient.

Use semantic success, warning, and danger colors only when the state requires those meanings. Do not substitute cyan for an error or use red as decoration. Third-party brand colors may appear inside their own logos and identification chips, not as competing interface accents.

### Typography

The family names below describe the fonts that actually resolve on the landing, not legacy variable names.

#### Headings and display

- Rendered family: Instrument Sans.
- Fallback chain: Instrument Sans fallback, Roobert, Inter Tight, Satoshi, system sans.
- Weight: 400 for display and section headings; 500 only for compact subheadings.
- Display line height: `1.12`.
- Display tracking: `-1.092px` at 52px.
- Section-heading tracking: approximately `-0.025em`.

#### Body, navigation, and controls

- Rendered family: Geist Sans.
- Fallback chain: Geist Sans fallback, Inter, system sans.
- Weights: 400, 500, and 600.
- Landing body: 16px, line height `1.69`, tracking `0.048px`.
- Navigation and metadata: 10–14px with sufficient contrast.
- Long-form articles may use 16–18px and a 1.65–1.75 line height while preserving the same family.

#### Landing scale

| Role | Rendered rule | Weight | Line height |
| --- | --- | --- | --- |
| Hero display | `clamp(38px, 5vw, 52px)` | 400 | 1.12 |
| Section heading | `clamp(32px, 4vw, 48px)` | 400 | about 1.06–1.2 |
| Small heading | 20–32px | 400–500 | 1.2–1.25 |
| Body | 16px | 400 | 1.69 |
| Compact UI | 12–14px | 500–600 | 1.4–1.55 |
| Eyebrow/caption | 10px | 500–600 | 2.3 or compact UI rhythm |

At a 390px mobile viewport, the hero H1 resolves to approximately 46.8px with 52.4px line height, and section headings resolve to approximately 35.1px. Do not introduce larger legacy marketing scales or route-specific font systems.

Use one H1 per page and a logical heading order. Do not set display headings in the body font or use heavy weights to compensate for weak hierarchy.

## Layout

- Public shell maximum: 1200px.
- Landing V3 content wrap: 1120px within that shell.
- Desktop horizontal shell gutter: 24px; content wrap uses 20px per side.
- Mobile content wrap: 14px per side in V3 sections, with controls preserving 44px touch targets.
- Standard landing section spacing: 96px desktop and 64px mobile after final scoped overrides.
- The hero has its own rhythm: roughly 96–124px above the main content and 48px below.
- Primary prose measure: 60–75 characters.
- Landing section intros are intentionally centered and constrained. Dense product and operational surfaces may be left-aligned and tighter while preserving the same tokens and typography.
- Mobile reorders or removes secondary material when needed; it does not merely shrink desktop.

## Shape and elevation

| Element | Radius |
| --- | ---: |
| Compact control | 4–8px |
| Standard card | 10px |
| Feature panel | 16px |
| Large network or comparison shell | about 22px |
| Button, tag, or nav action | 9999px |

- Borders are the main structural device.
- Standard cards use a stone hairline and restrained shadow.
- The floating navbar and a major proof/preview panel may use stronger elevation.
- Glass and backdrop blur are reserved for the canonical floating navbar and the hero/commitment highlight treatment. Ordinary product surfaces remain solid and legible.

## Canonical public navigation

The public header is `src/components/header.tsx` as rendered inside Landing V3.

### Desktop

- The FiveMCoach mark sits at the left of the shell.
- Product, Solutions, Plans, and Blog sit in the centered floating navigation pill.
- Locale, theme, Login/Account, and Get Started/Dashboard sit at the right.
- Product, Solutions, and Plans open the existing animated descriptive dropdowns.
- On scroll, the central pill compacts and visually absorbs the brand/action treatment without changing destinations.

### Mobile

- The FiveMCoach mark and a minimum 44px menu trigger remain visible.
- Product, Solutions, and Plans become expandable groups; Blog remains a direct destination.
- Locale, appearance, and authentication actions remain available inside the menu.
- Opening the menu locks background scrolling; Escape closes it and focus returns to the trigger.

The header must preserve current locale handling, theme switching, authentication state, live destinations, keyboard behavior, focus restoration, and dropdown motion. Public routes reuse this header rather than approximating it with a route-specific navbar.

## Components

### Primary action

- Pill shape with a minimum 48px landing height and 44px minimum practical touch target elsewhere.
- 16px medium label on major landing CTAs.
- Dark ink text on a cyan gradient from `#67c3fb` through `#3ba6f1` to `#3398e1`.
- Restrained inset highlight, cyan glow, and clear hover, focus-visible, active, disabled, and loading states.
- Section CTA labels describe the result. The canonical anonymous navbar labels remain Login and Get Started; authenticated labels remain Account/Dashboard as implemented.

### Secondary action

- Transparent or quiet surface.
- One-pixel stone border.
- Pill geometry matching the primary action.
- Primary text and the same complete interaction states.

### Hero and commitment highlight

- Use the landing’s existing glass highlight implementation rather than a generic blue badge.
- Tight container padding: approximately `0.018em 0.13em 0.045em`.
- Radius: approximately `0.15em`.
- White/sky-wash glass gradient, cyan-edge text, 12px backdrop blur, and the existing one-time sweep.
- When reused at body sizes, scale the same proportions rather than expanding the container.
- Under reduced motion, render the completed highlight without the sweep animation.

### Cards and panels

- Group only content that benefits from a shared boundary.
- Use white cards on a white canvas in light mode and warm near-black cards on the dark canvas. Reserve the subtle stone surfaces for grouped or secondary content.
- Prefer borders and spacing over heavy shadows.
- Do not turn every list into an identical card grid.

### Forms

- Persistent labels and constraints before submission.
- Correct input type, autocomplete, and input mode.
- Field-level error association and a summary when several fields fail.
- Preserve safe user input after errors.
- Loading keeps the original action label visible and prevents duplicates.

### Tables and dense workspaces

- Preserve scanning density and task throughput.
- Use the shared fonts, semantic colors, focus, and states without imposing landing-page whitespace.
- Keep filters, sorting, pagination, permissions, and destructive confirmations explicit.

### Loading, empty, error, and success

- Loading reserves the final layout where practical.
- Empty states explain why the surface is empty and provide the relevant next action.
- Errors use safe, human-readable language with recovery.
- Success confirms what happened and what comes next.
- Never show raw infrastructure exceptions or fake success.

## Motion

- Interaction motion is normally at or below 200ms.
- Animate opacity and transform, not layout properties.
- Use ease-out curves without bounce.
- Landing entrance/highlight sequences may use restrained 600–700ms timing when they do not delay content.
- All nonessential motion respects `prefers-reduced-motion`.
- Content is visible by default; animation is an enhancement.
- Do not use `transition-all`.

## Imagery and brand marks

- The light cloud hero, dark night hero, FiveM ecosystem logos, diagrams, UI previews, and technical artifacts define the visual world.
- Prefer real UI, FiveM stack marks, server diagrams, code, configuration, and approved brand imagery over generic lifestyle photography.
- Third-party logos retain their own colors only inside their marks or chips.
- Decorative illustrations must not carry required meaning.
- Reserve dimensions and optimize likely LCP assets.

## Shell contracts

### Public

Canonical Landing V3 navbar and footer, warm-paper/dark-canvas foundation, generous section rhythm, one H1, clear evidence, and one primary next step.

### Authentication and checkout

Compact branded shell using the same typography and colors, persistent transaction context, clear validation, safe callbacks, visible price truth, cancellation/recovery, and no large public-footer distraction during payment.

### Member and classroom

Task-first navigation, clear current progress, resilient loading/error states, responsive reading/player layouts, and stable entitlement boundaries. Use the same fonts and semantic colors with denser application spacing.

### Account and billing

Current plan and payment state are explicit. Cancellation, upgrades, credits, seats, and destructive actions have clear consequences and recovery.

### Admin

Dense workflow usability is preserved. Brand migration changes visual foundations and components, not role guards, data ownership, mutations, or operational information architecture.

## Content and copy

- Sentence case, active voice, and concrete FiveM language.
- No em dashes in newly written customer-facing copy.
- No fake urgency, income claims, ranking promises, or vague transformation language.
- Section CTAs name the outcome; canonical navbar labels remain as rendered on Landing V3.
- Headings state the user’s decision or outcome.
- Proof requires a traceable source.
- Membership, VIP, and Enterprise are the only public offer names.

## Accessibility and localization

- Semantic landmarks and logical headings.
- Full keyboard use and a 2px cyan focus ring with approximately 3px offset.
- Controls expose names, roles, values, and expanded/selected/error states.
- Body contrast targets at least 4.5:1 and large text at least 3:1.
- Touch targets are at least 44×44px where practical.
- Support 200% zoom, long content, and localization expansion.
- English is the only indexable marketing locale until equivalent copy is human-reviewed.
- Do not concatenate translated fragments or rely on fixed English lengths.

## Prohibited patterns

- Treating legacy global variables or a route-specific theme as more authoritative than the landing.
- Competing accent colors outside third-party marks or semantic status states.
- Heavy decorative gradients, purple AI aesthetics, or generic glass cards.
- Heavy headings as the default hierarchy.
- Hidden content that depends on an animation firing.
- Hover-only meaning.
- Raw hex colors in new components when a landing-derived semantic token exists.
- Route-specific font systems.
- Unverified testimonials, counts, awards, ratings, partnerships, or turnaround claims.
- Public Builder or Elite offer naming.

## Definition of done for a surface

- Visually matches the rendered Landing V3 typography, palette, navbar/footer behavior, radii, focus, and motion language.
- Uses landing-derived semantic tokens rather than legacy globals.
- Works in dark and light mode.
- Works at narrow mobile and desktop widths without horizontal overflow.
- Has logical headings, visible focus, keyboard behavior, and reduced-motion support.
- Covers applicable loading, empty, error, success, disabled, permission, and recovery states.
- Contains one clear primary task and action.
- Preserves existing permissions, payments, data, and operational behavior.
- Passes focused tests and browser verification recorded in `STATUS.md`.
