"use client";

import React from "react";
import { LottieAnimation } from "@/components/ui/LottieAnimation";

interface SignInPageProps {
  title?: React.ReactNode;
  description?: React.ReactNode;
  /** Brand wordmark shown beside the mark. Defaults to "FiveM Coach". */
  brandName?: React.ReactNode;
  /** Muted line under the wordmark. Defaults to "by Quasar". */
  brandTagline?: React.ReactNode;
  brandAnimationSrc?: string;
  /** @deprecated Use brandTagline. Kept as a fallback for existing callers. */
  eyebrow?: React.ReactNode;
  /** @deprecated Background is provided by .brand-aurora-bg — this prop is ignored. */
  heroImageSrc?: string;
  children?: React.ReactNode;
}

/**
 * Auth shell. One brand mark, one wordmark, a single product-scale heading, and
 * a calm opaque card — all sharing one left-aligned spine with the form fields
 * inside. The aurora photo background comes from `.brand-aurora-bg`.
 */
export const SignInPage = ({
  brandName = "FiveM Coach",
  brandTagline,
  eyebrow = "by Quasar",
  title = <span className="font-light text-foreground">Welcome</span>,
  description = "Access your account and continue your journey with us.",
  brandAnimationSrc = "/animations/astronaut-pro.lottie",
  children,
}: SignInPageProps) => {
  const tagline = brandTagline ?? eyebrow;

  return (
    <div className="dark brand-aurora-bg w-full overflow-hidden text-foreground">
      <section className="relative z-10 flex min-h-[100dvh] items-center justify-center px-5 pb-12 pt-24 sm:px-8">
        <div className="animate-element w-full max-w-[420px] rounded-2xl border border-border bg-card p-7 shadow-[0_24px_60px_-28px_rgba(0,0,0,0.7)] ring-1 ring-inset ring-white/[0.04] sm:p-8">
          {/* Identity: one mark, one wordmark — said once. */}
          <div className="flex items-center gap-3">
            <span
              className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-brand/15 bg-[var(--surface-2)]"
              aria-hidden="true"
            >
              <LottieAnimation
                src={brandAnimationSrc}
                className="h-full w-full"
                loop
                autoplay
                speed={0.85}
              />
            </span>
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="truncate text-[15px] font-bold text-foreground">
                {brandName}
              </span>
              {tagline ? (
                <span className="truncate text-xs font-medium text-muted-foreground">
                  {tagline}
                </span>
              ) : null}
            </span>
          </div>

          {/* Heading: product scale, left-aligned, never shouting. */}
          {title || description ? (
            <div className="mt-6 space-y-1.5">
              {title ? (
                <h1 className="text-pretty text-[1.75rem] font-semibold leading-[1.15] tracking-[-0.02em] text-foreground">
                  {title}
                </h1>
              ) : null}
              {description ? (
                <p className="text-pretty text-[0.95rem] leading-relaxed text-muted-foreground">
                  {description}
                </p>
              ) : null}
            </div>
          ) : null}

          {children ? <div className="mt-7">{children}</div> : null}
        </div>
      </section>
    </div>
  );
};

