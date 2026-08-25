# FiveMCoach Problem Comparison Ladder Refinement

## Objective

Refine the approved `#problem` comparison so it feels less compressed and the supported path reads as a clear four-step ladder rather than a generic rising chart.

## Scope

Only the comparison frame, its internal spacing, and the supported route illustration change. Existing copy, behavior cards, outcome blocks, summaries, CTA behavior, localization, theme system, and surrounding sections remain intact.

## Composition

- Increase the comparison frame's usable desktop width while retaining the existing page container.
- Increase lane padding, card gaps, and vertical breathing room without making the section excessively tall.
- Preserve equal panel widths and equal desktop heights.
- Keep the two-panel desktop composition and the existing stacked tablet/mobile composition.

## Supported ladder

The supported graph becomes a four-step ascending ladder:

1. **Direction** using the existing Compass icon.
2. **Context** using the existing MessageCircleMore icon.
3. **Playbook** using the existing BookOpenCheck icon.
4. **Launch** using the existing Rocket icon.

Each milestone is positioned directly on the rising path inside a centered circular marker. Icons must use the existing Lucide family, remain optically centered, and use semantic FiveMCoach accent tokens. Compact text labels appear beneath or adjacent to their milestone only when space permits without crowding.

The route remains decorative and uses `aria-hidden="true"`. The nearby behavior cards provide the accessible textual explanation.

## Unsupported route

Keep the unsupported path icon-free, dotted, and visibly uncertain. Do not add symbolic milestones to this graph. This preserves immediate contrast with the structured ladder.

## Responsive behavior

- Desktop: four milestones remain visible on one ascending route with comfortable separation.
- Tablet: panels stack before the graphs or cards become compressed.
- Mobile: retain all four milestone icons but omit graph labels if needed; keep markers at least visually distinct without creating touch-target expectations because the graph is non-interactive.
- No horizontal overflow or clipped translated content.

## Motion

- Draw the route once when the comparison enters view.
- Reveal milestones sequentially from Direction to Launch using opacity and scale only.
- Do not animate layout properties.
- Under `prefers-reduced-motion: reduce`, render the complete ladder immediately.

## Visual system and accessibility

- Reuse V3 semantic surface, border, text, accent, radius, and shadow tokens.
- Keep dark mode intentional and legible.
- Do not use color as the only distinction: icons and the ascending sequence communicate structure.
- Decorative SVG and milestone content remain hidden from assistive technology because equivalent meaning exists in visible section copy and lists.
- Add no dependency and preserve the existing CTA destination `#journey`.

## Expected files

- `src/components/landing-v3/ProblemContrast.tsx`
- `src/components/landing-v3/landing-v3.css`

No localization changes are expected.

## Verification

- Run the focused landing V3 test and TypeScript.
- Verify desktop and mobile layouts in light and dark modes.
- Confirm four correctly centered milestone icons, a visibly ascending ladder, no squeezed cards, no horizontal overflow, reduced-motion fallback, unchanged CTA, and a clean browser console.
