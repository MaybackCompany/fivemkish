"use client";
/* Registry + forwardRef wrapper for the vendored Its Hover animated icons.
   Each icon self-animates on its own hover, and also exposes
   startAnimation/stopAnimation so a parent (card / table group) can drive all
   of its icons at once on a single hover. */
import { forwardRef } from "react";
import type { AnimatedIconHandle, AnimatedIconProps } from "@/components/ui/types";
import BookIcon from "./book-icon";
import EyeIcon from "./eye-icon";
import UsersGroupIcon from "./users-group-icon";

// Used only by the comparison-table group headers. These icons ship with mixed
// viewBoxes; `sw` normalizes the stroke so every icon reads at the same visual
// weight (~8% of the icon box) — without it the 48-viewBox book would render
// hair-thin next to the 24-viewBox ones.
const REGISTRY = {
  book: { C: BookIcon, sw: 4 },
  eye: { C: EyeIcon, sw: 2 },
  usersGroup: { C: UsersGroupIcon, sw: 2 },
} as const;

export type AnimatedIconKey = keyof typeof REGISTRY;

interface AnimatedIconComponentProps extends AnimatedIconProps {
  name: AnimatedIconKey;
}

export const AnimatedIcon = forwardRef<AnimatedIconHandle, AnimatedIconComponentProps>(
  ({ name, strokeWidth, ...rest }, ref) => {
    const { C, sw } = REGISTRY[name];
    return <C ref={ref} strokeWidth={strokeWidth ?? sw} {...rest} />;
  },
);
AnimatedIcon.displayName = "AnimatedIcon";

