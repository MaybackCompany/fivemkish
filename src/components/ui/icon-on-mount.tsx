"use client";

import { useEffect, useRef, type ComponentType } from "react";
import type { AnimatedIconHandle, AnimatedIconProps } from "./types";

interface PlayOnMountProps extends AnimatedIconProps {
  /** An itshover animated-icon component (forwardRef with start/stopAnimation). */
  icon: ComponentType<AnimatedIconProps & { ref?: React.Ref<AnimatedIconHandle> }>;
}

/**
 * Fires an itshover icon's animation once when it mounts, for reveal-on-appear
 * and loading/empty states where there's no hover to trigger it. One-shot,
 * transform/opacity only (the underlying icon), reduced-motion-safe.
 */
export function PlayOnMount({ icon: Icon, ...props }: PlayOnMountProps) {
  const ref = useRef<AnimatedIconHandle>(null);
  useEffect(() => {
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!reduce) ref.current?.startAnimation();
  }, []);
  return <Icon ref={ref} {...props} />;
}

