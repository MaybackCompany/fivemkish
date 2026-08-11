/* Inline secondary action pill — the ONE treatment for sentence-level actions
   ("Or book a call", "See the facts and sources"). Replaces the browser-default
   underlined-link look. Polymorphic `as` so the semantic element stays real:
   pass `as={Link}` + href for navigation, `as={CalBookButton}` for the booking
   modal (it renders its own <button type="button"> and keeps the Cal wiring).
   Never nests interactives. Sheen respects prefers-reduced-motion (scoped
   exception to the motion-for-everyone lock, DECISIONS 2026-07-23).

   2026-07-25: the trailing ArrowRight was REMOVED. It violated the global
   no-arrows-on-CTAs directive twice over — a literal arrow glyph on a call to
   action, plus a translateX nudge on hover, which is the arrow-on-hover variant
   the directive calls out by name. The pill still reads as an action through the
   border, the weight, the sheen and the hover background shift; nothing about
   the affordance depended on the glyph. */
import type { ComponentPropsWithoutRef, ElementType, ReactNode } from "react";

type InlineActionOwnProps<T extends ElementType> = {
  as?: T;
  className?: string;
  children: ReactNode;
};

export type InlineActionProps<T extends ElementType = "button"> =
  InlineActionOwnProps<T> &
    Omit<ComponentPropsWithoutRef<T>, keyof InlineActionOwnProps<T>>;

export function InlineAction<T extends ElementType = "button">(
  props: InlineActionProps<T>,
) {
  const { as, className = "", children, ...rest } = props;
  const Comp: ElementType = as ?? "button";
  const buttonType = Comp === "button" ? { type: "button" as const } : {};
  return (
    <Comp {...buttonType} {...rest} className={`ia ${className}`.trim()}>
      <span className="ia__sheen" aria-hidden />
      <span className="ia__label">{children}</span>
    </Comp>
  );
}

