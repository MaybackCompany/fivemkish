"use client";

import { DISCORD_INVITE_URL } from "@/lib/brand";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  AlertTriangle, ArrowRight, CalendarCheck, Check, Copy, Crosshair,
  DoorOpen, Loader2, Mail, MessageCircle, Skull, UserX, Users, Wallet, Wrench,
  type LucideIcon,
} from "lucide-react";
import { trackEvent } from "@/lib/analytics";
import { TESTIMONIALS as ALL_TESTIMONIALS } from "@/data/testimonials";
import { MISTAKES, MISTAKES_MAGNET_SLUG, scoreTierFor } from "./mistakes-data";
import { TurnstileWidget, TURNSTILE_SITE_KEY } from "./TurnstileWidget";

const DISCORD_URL = DISCORD_INVITE_URL;
const AUDIT_CALL_URL = "https://cal.com/kishi/fivemaudit";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ICONS: Record<string, LucideIcon> = {
  Crosshair, Wrench, UserX, Wallet, DoorOpen, Copy, Users,
};

const PROOF = [
  { value: "60,000+", label: "scripts sold" },
  { value: "6", label: "Tebex Legends Awards" },
  { value: "200+", label: "server owners helped" },
];

// Real customer testimonials, reused from the landing page (same source of
// truth: @/data/testimonials) so the names, photos, and 5-star reviews here
// match the wall of love and read as genuine. Picked by name (stable if the
// data reorders); all three are real FiveM server owners.
const TESTIMONIAL_PICKS = ["Cryvie", "Grady", "Nillie"];
const TESTIMONIALS = TESTIMONIAL_PICKS.map((n) =>
  ALL_TESTIMONIALS.find((t) => t.name === n),
).filter((t): t is NonNullable<typeof t> => Boolean(t));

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

export function MistakesClient() {
  const [flagged, setFlagged] = useState<Set<number>>(new Set());
  const [email, setEmail] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const resultsRef = useRef<HTMLDivElement>(null);
  const scoredFired = useRef(false);

  const count = flagged.size;
  const tier = useMemo(() => scoreTierFor(count), [count]);

  // Analytics: page view once.
  useEffect(() => {
    trackEvent("lead_magnet_view", { source: utmSource(), magnet: MISTAKES_MAGNET_SLUG });
  }, []);

  // Analytics: fire `scored` once the owner has engaged with the checklist.
  useEffect(() => {
    if (count >= 1 && !scoredFired.current) {
      scoredFired.current = true;
      trackEvent("lead_magnet_scored", { mistake_count: count, magnet: MISTAKES_MAGNET_SLUG });
    }
  }, [count]);

  function toggle(id: number) {
    setFlagged((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
        trackEvent("lead_magnet_mistake_checked", { mistake_id: id, magnet: MISTAKES_MAGNET_SLUG });
      }
      return next;
    });
  }

  function scrollToChecklist() {
    document.getElementById("checklist")?.scrollIntoView({ behavior: "smooth", block: "start" });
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
      const mistakes = [...flagged].sort((a, b) => a - b);
      const res = await fetch("/api/mistakes/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: value,
          mistakes,
          mistake_count: mistakes.length,
          locale: document.documentElement.lang || "en",
          source: utmSource(),
          turnstileToken,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ?? "Something went wrong. Please try again.");
      }
      trackEvent("lead_magnet_submit", { mistake_count: count, source: utmSource(), magnet: MISTAKES_MAGNET_SLUG });
      setSubmitted(true);
      requestAnimationFrame(() =>
        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      // Single-use token spent on a failed attempt — force a fresh challenge.
      setTurnstileToken("");
      setTurnstileReset((n) => n + 1);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen">
      {/* ─── Hero ─────────────────────────────────────────── */}
      <section className="px-4 pt-16 pb-10 md:pt-24 md:pb-14">
        <div className="mx-auto max-w-2xl text-center">
          <p className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-destructive">
            <Skull className="h-3.5 w-3.5" strokeWidth={1.5} />
            Free server diagnostic
          </p>
          <h1 className="mt-3 font-display text-3xl font-semibold leading-[1.12] md:text-[2.6rem]">
            Most FiveM server owners are making 4 of these 7 mistakes right now.
            <span className="text-accent"> Which ones are killing your server?</span>
          </h1>
          <p className="mt-5 text-sm leading-relaxed text-muted-foreground md:text-base">
            A 2-minute diagnostic. No email required to start, you&apos;ll see which mistakes
            apply to you instantly. Built by the team behind 60,000+ scripts sold and 6 Tebex
            Legends Awards.
          </p>
          <button
            type="button"
            onClick={scrollToChecklist}
            className="mt-7 inline-flex items-center gap-2 rounded-xl bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground transition-[transform,background-color] duration-150 hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.98]"
          >
            Diagnose my server
            <ArrowRight className="h-4 w-4" />
          </button>
          <p className="mt-3 text-xs text-muted-foreground">
            Takes 2 minutes. We ask for your email only at the end, to send the full fix report. No spam.
          </p>

          {/* Verifiable proof (replaces unverifiable testimonials) */}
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

      {/* ─── Social proof ─────────────────────────────────── */}
      <section className="px-4 pb-6">
        <div className="mx-auto grid max-w-4xl grid-cols-1 gap-4 md:grid-cols-3">
          {TESTIMONIALS.map((t) => (
            <figure
              key={t.name}
              className="flex flex-col rounded-2xl border border-border bg-card p-5"
            >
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

      {/* ─── The 7 mistakes ───────────────────────────────── */}
      <section id="checklist" className="scroll-mt-20 px-4 pb-6">
        <div className="mx-auto max-w-2xl">
          <h2 className="text-center font-display text-xl font-semibold md:text-2xl">
            The 7 deadly mistakes
          </h2>
          <p className="mt-2 text-center text-sm text-muted-foreground">
            Tap each one that sounds like your server. Your score updates live.
          </p>

          <div className="mt-7 flex flex-col gap-3">
            {MISTAKES.map((m) => {
              const Icon = ICONS[m.icon] ?? AlertTriangle;
              const on = flagged.has(m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(m.id)}
                  className={`group rounded-2xl border p-5 text-left transition-[border-color,background-color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:p-6 ${
                    on
                      ? "border-destructive/50 bg-destructive/[0.06]"
                      : "border-border bg-card hover:border-accent/40"
                  }`}
                >
                  <div className="flex items-start gap-4">
                    <span
                      className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl transition-colors duration-150 ${
                        on ? "bg-destructive/15 text-destructive" : "bg-accent/10 text-accent"
                      }`}
                    >
                      <Icon className="h-5 w-5" strokeWidth={1.5} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="font-display text-base font-semibold leading-snug text-foreground md:text-lg">
                          <span className="text-muted-foreground">{m.id}. </span>
                          {m.title}
                        </h3>
                        <span
                          className={`mt-0.5 flex h-6 shrink-0 items-center gap-1 rounded-full px-2 text-[11px] font-semibold transition-colors duration-150 ${
                            on
                              ? "bg-destructive text-white"
                              : "bg-secondary text-muted-foreground group-hover:bg-accent/10 group-hover:text-accent"
                          }`}
                        >
                          {on ? (<><Check className="h-3 w-3" /> This is me</>) : "Tap if this is you"}
                        </span>
                      </div>
                      <p className="mt-2 text-sm italic text-muted-foreground">{m.looksLike}</p>
                      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{m.whyKills}</p>
                      <p className="mt-3 text-sm font-medium text-foreground">{m.selfCheck}</p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ─── Score + email capture / success ──────────────── */}
      <section className="px-4 pb-24 pt-4">
        <div ref={resultsRef} className="mx-auto max-w-2xl scroll-mt-20">
          {/* Live score bar */}
          <div className="rounded-2xl border border-border bg-card p-6">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium text-foreground">You&apos;ve flagged {count} of 7</span>
              <span className="font-semibold text-accent">{tier.label}</span>
            </div>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-border">
              <div
                className={`h-full rounded-full transition-[width] duration-300 ease-out ${
                  count >= 4 ? "bg-destructive" : "bg-accent"
                }`}
                style={{ width: `${(count / 7) * 100}%` }}
              />
            </div>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{tier.message}</p>
          </div>

          {/* Email gate / success */}
          {submitted ? (
            <div
              className="mt-5 rounded-2xl border border-border bg-card p-6 md:p-8"
              style={{ animation: "mistakesFadeIn 300ms ease-out" }}
            >
              <div className="flex items-center gap-2 text-success">
                <Check className="h-5 w-5" />
                <p className="text-sm font-semibold">Report incoming. Check your inbox.</p>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                We just sent your personalized fix report. Here&apos;s what&apos;s coming next:
              </p>
              <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                <li><strong className="text-foreground">Now:</strong> your {count} flagged mistakes, ranked, plus the #1 fix.</li>
                <li><strong className="text-foreground">In a few days:</strong> the Server Owner&apos;s Toolkit, free templates and scripts.</li>
                <li><strong className="text-foreground">Then:</strong> how real owners fixed these exact problems.</li>
              </ul>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <a
                  href={AUDIT_CALL_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackEvent("lead_magnet_audit_booked", { mistake_count: count, magnet: MISTAKES_MAGNET_SLUG })}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-accent-foreground transition-colors duration-150 hover:bg-accent-hover"
                >
                  <CalendarCheck className="h-4 w-4" />
                  Book a free 15-min audit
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
            <div className="mt-5 rounded-2xl border border-border bg-card p-6 md:p-8">
              <h2 className="font-display text-xl font-semibold md:text-2xl">
                {count > 0
                  ? `You flagged ${count} mistake${count === 1 ? "" : "s"}. Want the fix?`
                  : "Want the full fix report?"}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                We&apos;ll send a personalized report with the exact steps to fix each mistake you
                flagged, in order of impact, plus the free Server Owner&apos;s Toolkit.
              </p>
              <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-3">
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <label htmlFor="mistakes-email" className="sr-only">Email address</label>
                  <input
                    id="mistakes-email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background py-3 pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground/60 transition-colors duration-150 focus:border-accent focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  />
                </div>
                {/* Cloudflare Turnstile (renders only when NEXT_PUBLIC_TURNSTILE_SITE_KEY is set) */}
                <TurnstileWidget onToken={setTurnstileToken} resetKey={turnstileReset} />
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground transition-[transform,background-color] duration-150 hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? (<><Loader2 className="h-4 w-4 animate-spin" /> Sending</>) : "Send me the fix"}
                </button>
              </form>
              {error && <p className="mt-2 text-xs font-medium text-destructive">{error}</p>}
              <p className="mt-3 text-xs text-muted-foreground">
                Free. No spam. Unsubscribe in one click.
              </p>
            </div>
          )}
        </div>
      </section>

      <style>{`@keyframes mistakesFadeIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }`}</style>
    </div>
  );
}

/** Read the ?source= UTM tag (falls back to "direct"). */
function utmSource(): string {
  if (typeof window === "undefined") return "direct";
  const s = new URLSearchParams(window.location.search).get("source");
  return s && s.length <= 40 ? s : "direct";
}

