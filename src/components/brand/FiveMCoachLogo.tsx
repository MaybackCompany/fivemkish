import Image from "next/image";
import type { CSSProperties } from "react";

import { cn } from "@/lib/utils";

type LogoVariant = "horizontal" | "mark" | "stacked";

interface FiveMCoachLogoProps {
  className?: string;
  decorative?: boolean;
  priority?: boolean;
  style?: CSSProperties;
  variant?: LogoVariant;
}

const variantClasses: Record<LogoVariant, string> = {
  horizontal: "aspect-[571/188] h-10",
  mark: "aspect-square h-10",
  stacked: "aspect-square h-12",
};

export function FiveMCoachLogo({
  className,
  decorative = false,
  priority = false,
  style,
  variant = "horizontal",
}: FiveMCoachLogoProps) {
  if (variant === "stacked") {
    return (
      <span
        aria-hidden={decorative || undefined}
        aria-label={decorative ? undefined : "FiveMCoach"}
        className={cn("relative inline-block shrink-0", variantClasses.stacked, className)}
        role={decorative ? undefined : "img"}
        style={style}
      >
        <Image
          alt=""
          className="fmc-logo__stacked object-contain"
          fill
          priority={priority}
          sizes="96px"
          src="/brand/fivemcoach/stacked.svg"
        />
      </span>
    );
  }

  const isHorizontal = variant === "horizontal";
  const lightSrc = isHorizontal
    ? "/brand/fivemcoach/wordmark-light.svg"
    : "/brand/fivemcoach/mark-light.png";
  const darkSrc = isHorizontal
    ? "/brand/fivemcoach/wordmark-dark.svg"
    : "/brand/fivemcoach/mark-dark.png";

  return (
    <span
      aria-hidden={decorative || undefined}
      aria-label={decorative ? undefined : "FiveMCoach"}
      className={cn("relative inline-block shrink-0", variantClasses[variant], className)}
      role={decorative ? undefined : "img"}
      style={style}
    >
      <Image
        alt=""
        className="fmc-logo__light object-contain"
        fill
        priority={priority}
        sizes={isHorizontal ? "180px" : "64px"}
        src={lightSrc}
      />
      <Image
        alt=""
        className={cn(
          "fmc-logo__dark object-contain",
          isHorizontal && "fmc-logo__dark--horizontal",
        )}
        fill
        priority={priority}
        sizes={isHorizontal ? "180px" : "64px"}
        src={darkSrc}
      />
    </span>
  );
}
