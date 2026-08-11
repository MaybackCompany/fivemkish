"use client";

import { cn } from "@/lib/utils";
import type { ElementType } from "react";

/**
 * MotionIcon, itshover-style icon wrapper.
 *
 * Honors itshover.com's "icons that move with intent" philosophy by
 * adding intentional hover motion to any stroke icon. Designed to be
 * paired with a parent `group` class so the icon reacts to button or
 * link hover state rather than its own hover hit-area.
 *
 * Usage:
 *   <button className="group ...">
 *     Choose My Build Path
 *     <MotionIcon icon={Send} motion="send" />
 *   </button>
 *
 * Motion modes:
 *   send   - slide right + slightly up (CTAs, arrows)
 *   bounce - hop up                    (rocket, send, sparkles)
 *   pulse  - scale up                  (heart, badge, alert)
 *   spin   - rotate +12deg             (gear, settings, refresh)
 *   wiggle - rotate -6deg              (flame, sparkle, lightning)
 *   scale  - subtle scale up           (default, safe-everywhere)
 */

export type MotionMode = "send" | "bounce" | "pulse" | "spin" | "wiggle" | "scale";

interface MotionIconProps {
  icon: ElementType;
  motion?: MotionMode;
  className?: string;
  strokeWidth?: number;
  ariaHidden?: boolean;
}

const motionClass: Record<MotionMode, string> = {
  send: "group-hover:translate-x-1 group-hover:-translate-y-0.5",
  bounce: "group-hover:-translate-y-1",
  pulse: "group-hover:scale-110",
  spin: "group-hover:rotate-12",
  wiggle: "group-hover:-rotate-6",
  scale: "group-hover:scale-125",
};

export function MotionIcon({
  icon: Icon,
  motion = "scale",
  className,
  strokeWidth = 1.8,
  ariaHidden = true,
}: MotionIconProps) {
  return (
    <Icon
      strokeWidth={strokeWidth}
      aria-hidden={ariaHidden}
      className={cn(
        "transition-[transform] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)]",
        motionClass[motion],
        className,
      )}
    />
  );
}

export default MotionIcon;

