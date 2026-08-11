"use client";

import { DISCORD_INVITE_URL } from "@/lib/brand";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useLocale } from "next-intl";
import {
  ArrowRight, Boxes, Building2, Calculator, CalendarCheck, Car, Check, Code2,
  Globe, GraduationCap, KeyRound, Loader2, Mail, MessageCircle, MessageSquare,
  Rocket, Server, Shirt, Users, type LucideIcon,
} from "lucide-react";
import { trackEvent } from "@/lib/analytics";
import { TESTIMONIALS as ALL_TESTIMONIALS } from "@/data/testimonials";
import {
  BUILD_PATHS, COST_ITEMS, DEFAULT_SELECTION, SERVER_COST_MAGNET_SLUG, totalsFor,
} from "./server-cost-data";
import { TurnstileWidget, TURNSTILE_SITE_KEY } from "../mistakes/TurnstileWidget";
import { localePathPrefix } from "@/i18n/config";

const DISCORD_URL = DISCORD_INVITE_URL;
const CAL_URL = "https://cal.com/kishi/fivemaudit";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ICONS: Record<string, LucideIcon> = {
  Boxes, Shirt, Building2, Car, KeyRound, Server, Globe, MessageSquare, Code2,
  GraduationCap, Users, Rocket,
};

const PROOF = [
  { value: "60,000+", label: "scripts sold" },
  { value: "6", label: "Tebex Legends Awards" },
  { value: "200+", label: "server owners helped" },
];

const TESTIMONIAL_PICKS = ["Cryvie", "Grady", "Nillie"];
const TESTIMONIALS = TESTIMONIAL_PICKS.map((n) =>
  ALL_TESTIMONIALS.find((t) => t.name === n),
).filter((t): t is NonNullable<typeof t> => Boolean(t));

/** EUR range display: "EUR 150" for a fixed value, "EUR 150 to 600" for a range. */
function eurRange(low: number, high: number): string {
  if (low === high) return `EUR ${low.toLocaleString("en-US")}`;
  return `EUR ${low.toLocaleString("en-US")} to ${high.toLocaleString("en-US")}`;
}

function Stars() {
  return (
    <span className="flex gap-0.5" role="img" aria-label="Rated 5 out of 5">
      {Array.from({ length: 5 }).map((_, i) => (
        <svg key={i} width={13} height={13} viewBox="0 0 24 24" fill="var(--star)" aria-hidden>
          <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
        </svg>
      ))}
    </span>
  );
}

export function ServerCostClient() {
  const locale = useLocale();
  const [selected, setSelected] = useState<Set<number>>(() => new Set(DEFAULT_SELECTION));
  const [email, setEmail] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const resultsRef = useRef<HTMLDivElement>(null);
  const scoredFired = useRef(false);

  const ids = useMemo(() => [...selected].sort((a, b) => a - b), [selected]);
  const totals = useMemo(() => totalsFor(ids), [ids]);

  // Analytics: page view once.
  useEffect(() => {
    trackEvent("lead_magnet_view", { source: utmSource(), magnet: SERVER_COST_MAGNET_SLUG });
  }, []);

  // Analytics: fire `scored` once the owner has changed the default selection.
  useEffect(() => {
    if (!scoredFired.current && ids.length !== DEFAULT_SELECTION.length) {
      scoredFired.current = true;
      trackEvent("lead_magnet_scored", { item_count: ids.length, magnet: SERVER_COST_MAGNET_SLUG });
    }
  }, [ids]);

  function toggle(id: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function scrollToBuilder() {
    document.getElementById("builder")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /** Resolve a build-path href to a real destination. */
  function pathHref(href: string): string {
    if (href === "cal") return CAL_URL;
    return `${localePathPrefix(locale)}${href}`;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    const value = email.trim();
    if (!EMAIL_RE.test(value)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (TURNSTILE_SITE_KEY && !turnstileToken) {
      setError("Please complete the verification below.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/server-cost/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: value,
          items: ids,
          locale: document.documentElement.lang || "en",
          source: utmSource(),
          turnstileToken,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ?? "Something went wrong. Please try again.");
      }
      trackEvent("lead_magnet_submit", { item_count: ids.length, source: utmSource(), magnet: SERVER_COST_MAGNET_SLUG });
      setSubmitted(true);
      requestAnimationFrame(() =>
        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setTurnstileToken("");
      setTurnstileReset((n) => n + 1);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen">
      {/* Hero */}
      <section className="px-4 pt-16 pb-10 md:pt-24 md:pb-14">
        <div className="mx-auto max-w-2xl text-center">
          <p className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-accent">
            <Calculator className="h-3.5 w-3.5" strokeWidth={1.5} />
            Free cost calculator
          </p>
          <h1 className="mt-3 font-display text-3xl font-semibold leading-[1.12] md:text-[2.6rem]">
            What does a FiveM server actually cost to launch?
            <span className="text-accent"> Add up your real number in 2 minutes.</span>
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-foreground md:text-base">
            A starter server is roughly EUR 100 to 350 one-time for core scripts, plus about EUR 20
            to 90 per month for the FiveM Element Club and hosting.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground md:text-base">
            Tick what your server needs and see the honest total: scripts, hosting, assets, the
            lot. Then see the three ways to build it. Made by the team behind Quasar Store.
          </p>
          <button
            type="button"
            onClick={scrollToBuilder}
            className="mt-7 inline-flex items-center gap-2 rounded-xl bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground transition-[transform,background-color] duration-150 hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.98]"
          >
            Build my estimate
            <ArrowRight className="h-4 w-4" />
          </button>
          <p className="mt-3 text-xs text-muted-foreground">
            No email to start. We ask only at the end, to send your full breakdown. No spam.
          </p>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-3">
            {PROOF.map((p) => (
              <div key={p.label} className="text-center">
                <div className="font-display text-xl font-semibold text-foreground">{p.value}</div>
                <div className="text-xs text-muted-foreground">{p.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Social proof */}
      <section className="px-4 pb-6">
        <div className="mx-auto grid max-w-4xl grid-cols-1 gap-4 md:grid-cols-3">
          {TESTIMONIALS.map((t) => (
            <figure key={t.name} className="flex flex-col rounded-2xl border border-border bg-card p-5">
              <Stars />
              <blockquote className="mt-3 text-[13px] italic leading-relaxed text-muted-foreground">
                &ldquo;{t.quote}&rdquo;
              </blockquote>
              <figcaption className="mt-4 flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={t.avatar}
                  alt=""
                  width={36}
                  height={36}
                  loading="lazy"
                  decoding="async"
                  className="h-9 w-9 shrink-0 rounded-full border border-border object-cover"
                />
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-semibold text-foreground">{t.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{t.role}</span>
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* Builder */}
      <section id="builder" className="scroll-mt-20 px-4 pb-6">
        <div className="mx-auto max-w-2xl">
          <h2 className="text-center font-display text-xl font-semibold md:text-2xl">
            What your server needs
          </h2>
          <p className="mt-2 text-center text-sm text-muted-foreground">
            Tick each piece you want. Essentials are on by default. Your total updates live.
          </p>

          <div className="mt-7 flex flex-col gap-3">
            {COST_ITEMS.map((item) => {
              const Icon = ICONS[item.icon] ?? Boxes;
              const on = selected.has(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(item.id)}
                  className={`group rounded-2xl border p-5 text-left transition-[border-color,background-color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:p-6 ${
                    on ? "border-accent/50 bg-accent/[0.05]" : "border-border bg-card hover:border-accent/40"
                  }`}
                >
                  <div className="flex items-start gap-4">
                    <span
                      className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl transition-colors duration-150 ${
                        on ? "bg-accent/15 text-accent" : "bg-secondary text-muted-foreground"
                      }`}
                    >
                      <Icon className="h-5 w-5" strokeWidth={1.5} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="font-display text-base font-semibold leading-snug text-foreground md:text-lg">
                          {item.name}
                        </h3>
                        <span className="mt-0.5 shrink-0 text-right text-[13px] font-semibold text-foreground">
                          {eurRange(item.lowEur, item.highEur)}
                          <span className="block text-[11px] font-normal text-muted-foreground">
                            {item.period === "once" ? "one-time" : "per month"}
                          </span>
                        </span>
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.note}</p>
                      <p className="mt-2 text-xs text-muted-foreground/80">{item.getIt}</p>
                    </div>
                    <span
                      className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border transition-colors duration-150 ${
                        on ? "border-accent bg-accent text-accent-foreground" : "border-border text-transparent group-hover:border-accent/40"
                      }`}
                      aria-hidden
                    >
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Live totals */}
          <div className="mt-6 rounded-2xl border border-border bg-card p-6">
            <p className="text-sm font-medium text-foreground">Your estimate</p>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl bg-secondary/50 p-4">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">To launch (one-time)</p>
                <p className="mt-1 font-display text-lg font-semibold text-foreground">
                  {eurRange(totals.onceLow, totals.onceHigh)}
                </p>
              </div>
              <div className="rounded-xl bg-secondary/50 p-4">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">To keep it running</p>
                <p className="mt-1 font-display text-lg font-semibold text-foreground">
                  {eurRange(totals.monthlyLow, totals.monthlyHigh)}
                  <span className="text-sm font-normal text-muted-foreground"> / month</span>
                </p>
              </div>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Estimates for third-party pieces. Quasar prices are exact. Your real number depends on
              the scripts and quality you pick.
            </p>
          </div>
        </div>
      </section>

      {/* Build paths */}
      <section className="px-4 pb-6">
        <div className="mx-auto max-w-4xl">
          <h2 className="text-center font-display text-xl font-semibold md:text-2xl">
            Now, who builds it?
          </h2>
          <p className="mt-2 text-center text-sm text-muted-foreground">
            Three ways to get there, whatever your budget and time.
          </p>
          <div className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-3">
            {BUILD_PATHS.map((path) => {
              const Icon = ICONS[path.icon] ?? GraduationCap;
              const external = path.href === "cal";
              return (
                <div key={path.id} className="flex flex-col rounded-2xl border border-border bg-card p-6">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent/10 text-accent">
                    <Icon className="h-5 w-5" strokeWidth={1.5} />
                  </span>
                  <h3 className="mt-4 font-display text-lg font-semibold text-foreground">{path.name}</h3>
                  <p className="text-sm font-medium text-accent">{path.tier}</p>
                  <p className="mt-1 text-sm font-semibold text-foreground">{path.price}</p>
                  <p className="mt-3 flex-1 text-sm leading-relaxed text-muted-foreground">{path.blurb}</p>
                  <a
                    href={pathHref(path.href)}
                    {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                    onClick={() => trackEvent("lead_magnet_scored", { path: path.id, magnet: SERVER_COST_MAGNET_SLUG })}
                    className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground transition-colors duration-150 hover:bg-accent-hover"
                  >
                    {path.ctaLabel}
                    <ArrowRight className="h-4 w-4" />
                  </a>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Email gate / success */}
      <section className="px-4 pb-24 pt-4">
        <div ref={resultsRef} className="mx-auto max-w-2xl scroll-mt-20">
          {submitted ? (
            <div
              className="rounded-2xl border border-border bg-card p-6 md:p-8"
              style={{ animation: "costFadeIn 300ms ease-out" }}
            >
              <div className="flex items-center gap-2 text-success">
                <Check className="h-5 w-5" />
                <p className="text-sm font-semibold">Breakdown incoming. Check your inbox.</p>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                We just sent your full server cost breakdown, itemized, with the best way to get
                each piece. Want us to walk it with you?
              </p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <a
                  href={CAL_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackEvent("lead_magnet_audit_booked", { magnet: SERVER_COST_MAGNET_SLUG })}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-accent-foreground transition-colors duration-150 hover:bg-accent-hover"
                >
                  <CalendarCheck className="h-4 w-4" />
                  Book a free 15-min call
                </a>
                <a
                  href={DISCORD_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-border bg-secondary px-5 py-3 text-sm font-semibold text-foreground transition-colors duration-150 hover:border-accent/40"
                >
                  <MessageCircle className="h-4 w-4" />
                  Join the free Discord
                </a>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-border bg-card p-6 md:p-8">
              <h2 className="font-display text-xl font-semibold md:text-2xl">
                Want the full breakdown?
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                We will send your itemized server cost breakdown, with the exact place to get each
                piece and the smartest way to build it for your budget.
              </p>
              <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-3">
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <label htmlFor="cost-email" className="sr-only">Email address</label>
                  <input
                    id="cost-email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background py-3 pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground/60 transition-colors duration-150 focus:border-accent focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  />
                </div>
                <TurnstileWidget onToken={setTurnstileToken} resetKey={turnstileReset} />
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground transition-[transform,background-color] duration-150 hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? (<><Loader2 className="h-4 w-4 animate-spin" /> Sending</>) : "Send me the breakdown"}
                </button>
              </form>
              {error && <p className="mt-2 text-xs font-medium text-destructive">{error}</p>}
              <p className="mt-3 text-xs text-muted-foreground">Free. No spam. Unsubscribe in one click.</p>
            </div>
          )}
        </div>
      </section>

      <style>{`@keyframes costFadeIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }`}</style>
    </div>
  );
}

/** Read the ?source= UTM tag (falls back to "direct"). */
function utmSource(): string {
  if (typeof window === "undefined") return "direct";
  const s = new URLSearchParams(window.location.search).get("source");
  return s && s.length <= 40 ? s : "direct";
}

