# AGENTS.md — FiveMCoach repository rules

These repository-specific rules supplement the parent Kishi Global instructions.

## Tailark registry fidelity is mandatory

When the user asks to use, install, copy, or take a design from Tailark, the
named Tailark component is the visual and interaction specification. Implement
the exact registry design with FiveMCoach copywriting. Do not reinterpret,
redesign, simplify, embellish, or “adapt” its visual composition unless the user
explicitly asks for a design change.

- Inspect the exact named registry source before implementation. Do not build an
  approximation from memory, a screenshot, or a similarly named component.
- Preserve the component's DOM composition, section order, layout, grid,
  alignment, dimensions, responsive breakpoints, spacing, typography scale,
  radii, borders, shadows, surfaces, imagery treatment, icon placement, motion,
  transitions, and interactions.
- Replace only the written content with approved FiveMCoach copy. Keep the
  original visual hierarchy and approximately equivalent copy lengths so the
  composition does not drift.
- Change URLs, accessible labels, identifiers, and data bindings only where
  required to make the FiveMCoach content and actions functional. These changes
  must not alter the visible design.
- Do not apply `design.md`, global component defaults, personal design taste, or
  “brand adaptation” in a way that changes the Tailark component. Tailark is the
  source of truth inside that requested component; the existing FiveMCoach
  system remains the source of truth outside it.
- Do not substitute a custom component because it is easier, smaller, already
  available, or avoids a dependency. Resolve compatibility while preserving the
  registry result. If the exact source is unavailable or cannot be integrated
  safely, report that blocker instead of silently approximating it.
- Verify fidelity in the browser at the reference desktop viewport and a narrow
  mobile viewport. Compare structure, proportions, spacing, typography,
  imagery, responsive behavior, and interactions before calling the task done.
- In status and handoff notes, say “exact Tailark design with FiveMCoach copy”
  only when that fidelity check actually passed. Do not describe a derivative or
  locally redesigned version as the requested Tailark component.

This rule applies to requests such as `pnpm dlx shadcn@latest add
@tailark-pro/<component>` and to Tailark component names supplied in comments,
screenshots, specifications, or task descriptions.
