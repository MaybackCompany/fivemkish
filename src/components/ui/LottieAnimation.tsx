"use client";

import dynamic from "next/dynamic";

const DotLottieReact = dynamic(
  () =>
    import("@lottiefiles/dotlottie-react").then((mod) => mod.DotLottieReact),
  { ssr: false }
);

interface LottieAnimationProps {
  src: string;
  className?: string;
  loop?: boolean;
  autoplay?: boolean;
  speed?: number;
}

export function LottieAnimation({
  src,
  className = "",
  loop = true,
  autoplay = true,
  speed = 1,
}: LottieAnimationProps) {
  const trimmedSrc = typeof src === "string" ? src.trim() : "";
  if (!trimmedSrc) {
    return <div className={className} aria-hidden="true" />;
  }
  return (
    <DotLottieReact
      src={trimmedSrc}
      loop={loop}
      autoplay={autoplay}
      speed={speed}
      className={className}
    />
  );
}

