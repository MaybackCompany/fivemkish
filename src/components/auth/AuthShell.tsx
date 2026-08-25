import Link from "next/link";
import Image from "next/image";
import type { ReactNode } from "react";
import { LockKeyhole } from "@/components/icons";
import { FiveMCoachLogo } from "@/components/brand/FiveMCoachLogo";
import { LocaleSwitcher } from "@/components/i18n/LocaleSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Logo } from "@/components/logo";
import { localePathPrefix } from "@/i18n/config";

interface AuthShellProps {
  locale: string;
  title: ReactNode;
  description: ReactNode;
  children: ReactNode;
  variant?: "split" | "recovery" | "checkout";
  alternate?: {
    prompt: string;
    label: string;
    href: string;
  };
}

function BrandLink({ locale }: { locale: string }) {
  return (
    <Link
      href={`${localePathPrefix(locale)}/`}
      aria-label="FiveMCoach home"
      className="inline-flex rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
    >
      <FiveMCoachLogo priority variant="horizontal" className="h-10" />
    </Link>
  );
}

function LegalLinks({ locale }: { locale: string }) {
  const base = localePathPrefix(locale);
  return (
    <p className="text-center text-xs leading-relaxed text-muted-foreground">
      By continuing, you agree to our{" "}
      <Link className="underline underline-offset-4 hover:text-foreground" href={`${base}/terms`}>
        Terms
      </Link>{" "}
      and{" "}
      <Link className="underline underline-offset-4 hover:text-foreground" href={`${base}/privacy`}>
        Privacy Policy
      </Link>
      .
    </p>
  );
}

function AuthUtilities() {
  return (
    <div className="flex min-h-11 items-center gap-1 rounded-full border border-border bg-card/80 p-1 shadow-sm backdrop-blur-sm">
      <LocaleSwitcher />
      <ThemeToggle size={36} />
    </div>
  );
}

export function AuthShell({
  locale,
  title,
  description,
  children,
  variant = "split",
  alternate,
}: AuthShellProps) {
  if (variant === "checkout") {
    return (
      <main
        className="fcm-auth-scope brand-accent brand-aurora-bg relative isolate grid min-h-dvh place-items-center overflow-hidden bg-background px-5 py-10 text-foreground sm:px-8"
        data-auth-template="designmd-compact-checkout"
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[42%] border-b border-border/70 bg-[var(--surface-2)]/55" />
        <div className="w-full max-w-[560px]">
          <div className="mb-6 flex items-center justify-between gap-4">
            <BrandLink locale={locale} />
            <div className="flex items-center gap-2">
              <span className="hidden min-h-10 items-center gap-2 rounded-full border border-border bg-card/80 px-4 text-xs font-semibold text-muted-foreground shadow-sm sm:inline-flex">
                <LockKeyhole className="size-3.5 text-accent" aria-hidden="true" />
                Secure checkout
              </span>
              <AuthUtilities />
            </div>
          </div>

          <section
            className="rounded-2xl border border-border/80 bg-card/95 p-6 shadow-[0_28px_80px_-48px_rgba(0,0,0,0.85)] backdrop-blur-xl sm:p-8"
            aria-labelledby="auth-title"
          >
            <div className="mb-7 border-b border-border/80 pb-6">
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-accent">
                Account and plan
              </p>
              <h1 id="auth-title" className="text-pretty text-[1.9rem] font-semibold leading-[1.08] tracking-[-0.04em] text-foreground">
                {title}
              </h1>
              <p className="mt-2 text-pretty text-sm leading-relaxed text-muted-foreground">
                {description}
              </p>
            </div>
            {children}
          </section>

          <div className="mt-6 space-y-4">
            {alternate ? (
              <p className="text-center text-sm text-muted-foreground">
                {alternate.prompt}{" "}
                <Link className="font-semibold text-foreground underline-offset-4 hover:underline" href={alternate.href}>
                  {alternate.label}
                </Link>
              </p>
            ) : null}
            <LegalLinks locale={locale} />
          </div>
        </div>
      </main>
    );
  }

  if (variant === "recovery") {
    return (
      <main className="fcm-auth-scope brand-accent brand-aurora-bg relative isolate grid min-h-dvh place-items-center overflow-hidden bg-background px-5 py-8 text-foreground sm:px-8 sm:py-12">
        <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-1/2 border-b border-border/70 bg-[var(--surface-2)]/55" />
        <div className="w-full max-w-[430px]">
          <div className="mb-6 flex items-center justify-between gap-4">
            <BrandLink locale={locale} />
            <AuthUtilities />
          </div>
          <section className="rounded-xl border border-border/80 bg-card/90 p-6 shadow-[0_24px_70px_-44px_rgba(0,0,0,0.9)] backdrop-blur-xl sm:p-8" aria-labelledby="auth-title">
            <div className="mb-6 flex size-10 items-center justify-center rounded-lg border border-border bg-muted text-accent">
              <LockKeyhole className="size-4" aria-hidden="true" />
            </div>
            <h1 id="auth-title" className="text-pretty text-[1.75rem] font-normal leading-tight tracking-[-0.035em] text-foreground">
              {title}
            </h1>
            <p className="mt-2 text-pretty text-[0.95rem] leading-relaxed text-muted-foreground">
              {description}
            </p>
            <div className="mt-7">{children}</div>
          </section>
          <div className="mt-6 space-y-4">
            {alternate ? (
              <p className="text-center text-sm text-muted-foreground">
                {alternate.prompt}{" "}
                <Link className="font-semibold text-foreground underline-offset-4 hover:underline" href={alternate.href}>
                  {alternate.label}
                </Link>
              </p>
            ) : null}
            <LegalLinks locale={locale} />
          </div>
        </div>
      </main>
    );
  }

  const base = localePathPrefix(locale);

  return (
    <main className="bg-background" data-auth-template="login-blocks-5">
      <div className="grid min-h-dvh lg:grid-cols-5">
        <div className="selection:text-blue-400! fixed inset-y-0 col-span-2 hidden w-2/5 selection:bg-black/20 lg:block">
          <Image
            src="https://images.unsplash.com/photo-1762600749688-8dfc960d86c5?q=80&w=2148&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D"
            alt="Abstract gradient background"
            fill
            priority
            sizes="40vw"
            className="object-cover"
          />
          <div className="mask-t-form-25% mask-t-to-60% absolute inset-0 from-black/60 to-black/20 backdrop-blur-xl" />
          <div className="bg-linear-to-t absolute inset-0 border-r from-black/60 to-black/20" />

          <div className="absolute bottom-12 left-12 right-12">
            <blockquote className="space-y-4">
              <p className="text-balance text-xl font-medium text-white">
                &quot;Build with a clear path, practical resources, and support when you get stuck.&quot;
              </p>
              <footer className="text-sm text-white/80">— FiveMCoach</footer>
            </blockquote>
          </div>
        </div>

        <div className="flex flex-col p-6 lg:col-span-3 lg:col-start-3 lg:p-12">
          <div className="flex items-center justify-between">
            <Link href={`${base}/`} aria-label="go home">
              <Logo className="h-5" />
            </Link>

            {alternate ? (
              <Link
                href={alternate.href}
                className="text-muted-foreground hover:text-foreground text-sm font-medium hover:underline"
              >
                {alternate.label}
              </Link>
            ) : null}
          </div>

          <div className="m-auto w-full max-w-xs">
            <div className="mb-8 space-y-2">
              <h1 id="auth-title" className="text-2xl font-semibold">
                {title}
              </h1>
              <p className="text-muted-foreground">{description}</p>
            </div>

            <section className="space-y-6" aria-labelledby="auth-title">
              {children}

              {alternate ? (
                <div className="text-muted-foreground mt-10 text-sm">
                  {alternate.prompt}{" "}
                  <Link
                    href={alternate.href}
                    className="text-primary font-medium hover:underline"
                  >
                    {alternate.label}
                  </Link>
                </div>
              ) : null}
            </section>
          </div>

          <div className="text-muted-foreground mt-auto text-center text-xs">
            By continuing, you agree to our{" "}
            <Link href={`${base}/terms`} className="hover:text-foreground underline">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link href={`${base}/privacy`} className="hover:text-foreground underline">
              Privacy Policy
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
