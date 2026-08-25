# FiveMCoach Problem Comparison Redesign

## Objective

Redesign the homepage `#problem` comparison so it communicates the choice between building alone and building with FiveMCoach as clearly and persuasively as the supplied two-option reference, while preserving FiveMCoach copy, brand tokens, behavior, and accessibility.

## Scope

Only the comparison presentation inside `ProblemContrast` changes. The section introduction, commitment line, CTA behavior, navigation, pricing, and other landing-page sections remain intact.

## User and outcome

For a FiveM server owner or developer who is comparing self-directed work with membership support, make the two paths understandable in one scan and make the supported path feel structured without overstating outcomes.

The observable completion signal is that the two paths, their three behaviors, and their three outcomes remain legible and visually comparable at desktop and mobile widths.

## Content strategy

- Preserve the current FiveMCoach localization keys and meaning.
- Add the compact section-level heading `You have 2 options:` above the comparison.
- Do not import Vantage branding, claims, colors, or language.
- Keep FiveMCoach's current neutral-versus-blue distinction.

## Composition

### Shared comparison frame

- Present two symmetrical panels in a single comparison frame on desktop.
- Allow the panels to stack on narrow screens without horizontal overflow.
- Place each path label in a centered tab that overlaps the panel's top border.
- Center the path eyebrow and quote beneath the tab.
- Keep panel heights aligned when both are side by side.

### Route illustrations

- The unsupported path uses a restrained dotted route that loops and doubles back to communicate uncertainty.
- The supported path uses a dotted ascending route with three clear milestones to communicate direction and progress.
- Route drawings are decorative and hidden from assistive technology.
- Animate the routes once when the comparison enters the viewport using opacity and SVG stroke-dashoffset only.
- With `prefers-reduced-motion: reduce`, render the final state immediately.

### Behavior cards

- Convert each path's three existing behavior rows into three equal cards in one row on desktop.
- Each card keeps its existing icon, short title, and supporting phrase.
- Cards stack or use a readable single-column layout on small screens.
- Use the existing icon family and semantic tokens.

### Outcome blocks

- Place the three existing outcomes immediately below the behavior cards.
- Use compact rectangular blocks rather than pills.
- Unsupported outcomes stay neutral; supported outcomes use the accessible FiveMCoach blue treatment.
- Preserve text labels as the primary signal so color is not the only differentiator.

### Summary

- Keep the existing summary at the bottom of each panel.
- Center it and separate it from the outcomes with a subtle border.

## Visual system

- Continue using the V3 semantic variables for surfaces, borders, text, accent, radius, and shadows.
- Use blue only for the supported path, selection, and progress.
- Avoid purple, heavy blur, gaming decoration, and unverified success language.
- Keep border radii and elevation consistent with the current landing page.
- Dark mode uses intentional surface and contrast tokens rather than inversion.

## Responsive behavior

- Desktop: two equal columns, three behavior cards and three outcome blocks per panel.
- Tablet: retain two columns only while each card remains readable; otherwise stack panels.
- Mobile: stack panels, reduce decorative route height, and stack behavior cards. Outcome blocks may remain three across only if labels fit without clipping; otherwise stack.
- Maintain practical 44px touch targets for interactive elements. The comparison itself remains non-interactive.

## Accessibility and performance

- Preserve logical heading order and semantic article/list structure.
- Decorative SVGs use `aria-hidden`.
- Text and controls must meet the existing accessible color-token treatment.
- Avoid layout-shifting entrance effects.
- Respect reduced motion.
- Add no production dependency and no new component system.

## Implementation boundary

Expected files:

- `src/components/landing-v3/ProblemContrast.tsx`
- `src/components/landing-v3/landing-v3.css`
- Existing localization files only if the new section heading cannot be expressed through an existing key.

Unrelated dirty-worktree changes must remain untouched.

## Verification

- Run the narrow TypeScript check available in the project.
- Verify the section in the running local site at desktop and mobile widths.
- Confirm light and dark modes, no horizontal overflow, route animation, reduced-motion fallback, and absence of browser console errors.
- Confirm all existing CTA destinations and content remain unchanged.
