"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Clock, Gift, Mail, Sparkles, X } from "lucide-react";
import { DiscordIcon } from "@/components/icons/DiscordIcon";
import { WHEEL_PRIZES, type WheelPrize } from "@/lib/wheel-prizes";

// Motion for everyone: the wheel spins regardless of the OS reduce-motion
// preference (matches the landing-v2 product decision). The spin is the whole
// point of the modal, and a non-spinning wheel reads as broken.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Path = "server_owner" | "developer" | "tebex_seller" | "all";
type TriggerSource = "exit_intent" | "time_popup" | "footer_form";

// Prize display data (labels, visible percentages, colors, weights) lives in the
// shared, code-free module. The winning prize is ROLLED SERVER-SIDE and the real
// Stripe code is minted server-side (see /api/wheel/claim); no promo code is ever
// shipped to the browser, so View-Source reveals nothing usable.

// Plain-English plan ladder shown after the spin, points the lead at the
// next step regardless of which prize they landed on.
const PLAN_LADDER: Array<{ name: string; line: string }> = [
  { name: "Builder", line: "Learn it yourself. The roadmap and the right order to build in." },
  { name: "Elite", line: "We build it with you. Plans, reviews, and an operator in your corner." },
  { name: "Enterprise", line: "We build it for you. Tell us the server, we make it real." },
];

const SESSION_KEY_SHOWN = "quasar_mystery_offer_shown";
const SESSION_KEY_CAPTURED = "quasar_lead_captured";
const DWELL_DELAY_MS = 180_000;

const PATHS: Array<{ id: Path; label: string; guide: string }> = [
  { id: "server_owner", label: "Server owner", guide: "FiveM Server Build Manual" },
  { id: "developer", label: "Developer", guide: "Lua Resource Builder Manual" },
  { id: "tebex_seller", label: "Tebex seller", guide: "Tebex Store Setup Manual" },
  { id: "all", label: "All of the above", guide: "Complete FiveM Manual" },
];

// ── Mystery Wheel visual system (ported from the Quasar "Mystery Wheel" design) ──
// The modal is a focused overlay, so it keeps the design's deep-navy casino
// treatment on every page, regardless of the active light/dark theme.
const GOLD = "#f4c84e";
const GOLD_RING = "rgba(244,200,78,0.18)";
const GOLD_RING_STRONG = "rgba(244,200,78,0.4)";
const GOLD_SOFT = "rgba(244,200,78,0.1)";

const DC = {
  card: "linear-gradient(155deg,#0f1623,#0a0f18)",
  panel: "radial-gradient(120% 90% at 50% 0%,#0c1422 0%,#080d15 70%)",
  border: "#1b2435",
  borderSoft: "#131c2b",
  field: "#0e1622",
  fieldBorder: "#202c3e",
  text: "#f7fafc",
  textMute: "#8a96a9",
  textFaint: "#76839a",
  hub: "radial-gradient(circle at 50% 35%,#16202f,#0a111c)",
  hubBorder: "#1d2840",
} as const;

// React.CSSProperties has no index signature for CSS custom properties.
type CSSVars = React.CSSProperties & Record<`--${string}`, string>;

// Pin the brand-accent blue to its dark-scope values so the forced-dark overlay
// looks identical on light pages (the .brand-accent scope would otherwise swap
// in a much darker blue under [data-theme="light"]).
const ACCENT_VARS: CSSVars = {
  "--accent": "oklch(0.6950 0.1650 256)",
  "--accent-hover": "oklch(0.7350 0.1600 256)",
  "--accent-foreground": "#ffffff",
};

// Spin duration (ms) + easing, matched to the Mystery Wheel design's 5.2s
// fully-eased landing. One source of truth so the CSS transition and the reveal
// delay can never drift apart.
const SPIN_MS = 5200;
const SPIN_EASE = "cubic-bezier(0.12, 0.72, 0.12, 1)";
const SPIN_TURNS = 6;

// Wheel geometry: each prize is a wedge CENTERED at `index * WHEEL_STEP` measured
// clockwise from the top pointer. Centering (not edge-starting) keeps the spin
// math and the SVG labels in lockstep.
const WHEEL_STEP = 360 / WHEEL_PRIZES.length;

// Next absolute rotation that lands the chosen wedge under the top pointer:
// accumulate FORWARD from the current angle (never a backward snap), add a
// sub-wedge jitter so it doesn't always stop dead-center, then SPIN_TURNS full
// turns for a long, satisfying spin.
function spinTarget(currentRotation: number, prizeIndex: number) {
  const center = prizeIndex * WHEEL_STEP;
  const jitter = (Math.random() - 0.5) * WHEEL_STEP * 0.55;
  const desiredMod = ((-(center + jitter) % 360) + 360) % 360;
  const currentMod = ((currentRotation % 360) + 360) % 360;
  let delta = desiredMod - currentMod;
  if (delta < 0) delta += 360;
  delta += 360 * SPIN_TURNS;
  return currentRotation + delta;
}

function wait(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

// The landing has `scroll-behavior: smooth` and lazy/content-visibility sections,
// so a native `#pricing` hash jump turns into a long smooth crawl across skeleton
// placeholders whose heights shift as chunks hydrate, and it lands in the wrong
// place. Instead: close the modal, jump instantly, then re-align a few times as
// the sections above settle to their real heights.
function goToPricing(onClose: () => void) {
  onClose();
  if (typeof window === "undefined") return;
  const align = () => {
    document
      .getElementById("pricing")
      ?.scrollIntoView({ behavior: "instant" as ScrollBehavior, block: "start" });
  };
  requestAnimationFrame(align);
  [150, 400, 800, 1300].forEach((t) => window.setTimeout(align, t));
  try {
    window.history.replaceState(null, "", "#pricing");
  } catch {
    /* ignore */
  }
}

async function submitMysteryLead({
  email,
  discord,
  path,
  source,
  prizeId,
}: {
  email: string;
  discord: string;
  path: Path;
  source: TriggerSource;
  prizeId: string;
}) {
  return fetch("/api/leads", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email,
      source,
      leadMagnet: `mystery:${source}:${path}:${prizeId}`,
      ...(discord ? { discordUsername: discord } : {}),
    }),
  });
}

interface SpinResult {
  prizeId: string;
  kind: "discount" | "guide";
  code?: string;
  expiresAt?: number;
}

// Roll the wheel SERVER-SIDE. The server picks the prize and, for a discount,
// mints a unique time-limited code — the client sends nothing that influences
// the outcome and no promo code is ever hardcoded here. Returns null on any
// failure (rate-limited, mint error, network) so the caller can show a retry.
async function spinWheel(): Promise<SpinResult | null> {
  try {
    const res = await fetch("/api/wheel/claim", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      ok?: boolean;
      prizeId?: string;
      kind?: "discount" | "guide";
      code?: string;
      expiresAt?: number;
    };
    if (!data?.ok || !data.prizeId || !data.kind) return null;
    return { prizeId: data.prizeId, kind: data.kind, code: data.code, expiresAt: data.expiresAt };
  } catch {
    return null;
  }
}

// Live countdown to a real Stripe `expires_at`. When it hits zero the code is
// genuinely dead, so this is urgency, not theater.
function Countdown({ expiresAt }: { expiresAt: number }) {
  const [remaining, setRemaining] = useState(() => Math.max(0, expiresAt - Date.now()));
  useEffect(() => {
    const id = window.setInterval(() => {
      setRemaining(Math.max(0, expiresAt - Date.now()));
    }, 1000);
    return () => window.clearInterval(id);
  }, [expiresAt]);
  const totalSec = Math.floor(remaining / 1000);
  const mm = String(Math.floor(totalSec / 60)).padStart(2, "0");
  const ss = String(totalSec % 60).padStart(2, "0");
  if (remaining <= 0) {
    return <span className="text-muted-foreground">Code expired. It was good while it lasted.</span>;
  }
  return (
    <span>
      Expires in <span className="font-mono tabular-nums">{mm}:{ss}</span>, use it before it is gone.
    </span>
  );
}

// SVG wheel constants. Drawn in a 300×300 user space; rendered responsively.
const WHEEL_VIEW = 300;
const WHEEL_R = 150;

// Polar point on the wheel: 0deg = top (12 o'clock), growing clockwise, which
// matches both the spin math and the top pointer.
function polar(deg: number, radius: number): readonly [number, number] {
  const a = ((deg - 90) * Math.PI) / 180;
  return [WHEEL_R + radius * Math.cos(a), WHEEL_R + radius * Math.sin(a)];
}

interface Wedge {
  id: string;
  d: string;
  color: string;
  short: string;
  angle: number;
  gold: boolean;
}

// One pie-slice path per prize, centered on its angle. SVG wedges (vs a single
// conic-gradient) give crisp dividers and let each label ride its own slice.
function buildWedges(): Wedge[] {
  const large = WHEEL_STEP > 180 ? 1 : 0;
  return WHEEL_PRIZES.map((prize, i) => {
    const [x0, y0] = polar(i * WHEEL_STEP - WHEEL_STEP / 2, WHEEL_R);
    const [x1, y1] = polar(i * WHEEL_STEP + WHEEL_STEP / 2, WHEEL_R);
    const d = `M${WHEEL_R},${WHEEL_R} L${x0.toFixed(2)},${y0.toFixed(2)} A${WHEEL_R},${WHEEL_R} 0 ${large} 1 ${x1.toFixed(2)},${y1.toFixed(2)} Z`;
    return { id: prize.id, d, color: prize.color, short: prize.short, angle: i * WHEEL_STEP, gold: prize.id === "qa100" };
  });
}

// Small white rim dots on the slice boundaries — pure decoration from the design.
function buildDots() {
  return WHEEL_PRIZES.map((_, i) => {
    const [x, y] = polar(i * WHEEL_STEP + WHEEL_STEP / 2, WHEEL_R - 7);
    return { key: i, x: x.toFixed(2), y: y.toFixed(2) };
  });
}

function Wheel({ rotation, spinning, result }: { rotation: number; spinning: boolean; result: WheelPrize | null }) {
  const wedges = useMemo(buildWedges, []);
  const dots = useMemo(buildDots, []);
  // Always-spin product decision: the transition plays whenever the disc moves;
  // when settled there is no transition, so the big accumulated angle never
  // snaps. (rotate(N*360 + θ) is visually identical to rotate(θ).)
  const transition = spinning ? `transform ${SPIN_MS}ms ${SPIN_EASE}` : "none";

  return (
    <div className="relative aspect-square w-[clamp(220px,68vw,300px)]" aria-hidden="true">
      {/* pulsing blue aura */}
      <div
        className="absolute inset-0 m-auto h-[78%] w-[78%] rounded-full"
        style={{
          background: "radial-gradient(circle, color-mix(in oklab, var(--accent) 60%, transparent), transparent 70%)",
          filter: "blur(28px)",
          animation: "mw-glow 4s ease-in-out infinite",
        }}
      />
      {/* faint gold rim + blue cast */}
      <div
        className="absolute rounded-full"
        style={{ inset: -4, border: `2px solid ${GOLD_RING}`, boxShadow: "0 0 0 6px rgba(8,13,21,0.6), 0 0 50px -8px color-mix(in oklab, var(--accent) 55%, transparent)" }}
      />
      {/* non-rotating gold pointer */}
      <div className="absolute left-1/2 top-[-9px] z-20 -translate-x-1/2" style={{ filter: "drop-shadow(0 3px 5px rgba(0,0,0,0.55))" }}>
        <div style={{ width: 0, height: 0, borderLeft: "12px solid transparent", borderRight: "12px solid transparent", borderTop: `21px solid ${GOLD}` }} />
      </div>

      {/* rotating disc */}
      <svg
        viewBox={`0 0 ${WHEEL_VIEW} ${WHEEL_VIEW}`}
        className="relative z-10 block h-full w-full"
        style={{ transform: `rotate(${rotation}deg)`, transition, willChange: spinning ? "transform" : "auto" }}
      >
        {wedges.map((w) => (
          <path key={w.id} d={w.d} fill={w.color} stroke="#0b1018" strokeWidth={1.5} />
        ))}
        {dots.map((d) => (
          <circle key={d.key} cx={d.x} cy={d.y} r={2.3} fill="rgba(255,255,255,0.5)" />
        ))}
        {wedges.map((w) => (
          <text
            key={`t-${w.id}`}
            x={WHEEL_R}
            y={46}
            transform={`rotate(${w.angle} ${WHEEL_R} ${WHEEL_R})`}
            textAnchor="middle"
            dominantBaseline="middle"
            fill={w.gold ? "#1b1402" : "#ffffff"}
            style={{ fontFamily: "var(--font-display, sans-serif)", fontSize: 14, fontWeight: 800, letterSpacing: "-0.01em" }}
          >
            {w.short}
          </text>
        ))}
        <circle cx={WHEEL_R} cy={WHEEL_R} r={WHEEL_R - 0.5} fill="none" stroke="#0b1018" strokeWidth={2} />
      </svg>

      {/* center hub — outside the SVG so it never rotates */}
      <div
        className="pointer-events-none absolute inset-0 z-30 m-auto grid h-[33%] w-[33%] place-items-center rounded-full"
        style={{ background: DC.hub, border: `3px solid ${DC.hubBorder}`, boxShadow: "0 6px 20px rgba(0,0,0,0.6), inset 0 0 16px rgba(0,0,0,0.5)" }}
      >
        {result ? (
          <div key={result.id} className="grid place-items-center leading-none" style={{ animation: "mw-pop 0.5s cubic-bezier(0.2,1.3,0.4,1)" }}>
            <span style={{ fontSize: "clamp(18px,5vw,24px)", fontWeight: 800, color: GOLD }}>{result.short}</span>
            <span className="mt-1 text-[9px] font-extrabold tracking-[0.2em]" style={{ color: "#cdd8e8" }}>
              {result.kind === "discount" ? "OFF" : "READY"}
            </span>
          </div>
        ) : (
          <div className="grid place-items-center gap-1">
            <img src="/logos/logoazul.webp" alt="" className="h-6 w-6 object-contain" />
            <span className="text-[9px] font-extrabold tracking-[0.18em]" style={{ color: "#9fb0c6" }}>MYSTERY</span>
          </div>
        )}
      </div>
    </div>
  );
}

function MysteryOfferDialog({
  source,
  onClose,
  initialEmail = "",
}: {
  source: TriggerSource;
  onClose: () => void;
  initialEmail?: string;
}) {
  const [path, setPath] = useState<Path>("server_owner");
  const [email, setEmail] = useState(initialEmail);
  const [discord, setDiscord] = useState("");
  const [unlockedPrize, setUnlockedPrize] = useState<WheelPrize | null>(null);
  const [claimedCode, setClaimedCode] = useState<string | null>(null);
  const [claimExpiresAt, setClaimExpiresAt] = useState<number | null>(null);
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const id = setTimeout(() => emailRef.current?.focus({ preventScroll: true }), 120);
    return () => clearTimeout(id);
  }, []);

  // Focus trap + Escape to close + restore focus to the trigger on unmount.
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;
      const node = dialogRef.current;
      if (!node) return;
      const focusable = node.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      previouslyFocused?.focus?.({ preventScroll: true });
    };
  }, [onClose]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!email.trim()) {
      setError("Enter your email to reveal the mystery bonus.");
      return;
    }

    if (!EMAIL_RE.test(email.trim())) {
      setError("Enter a valid email to reveal the bonus.");
      return;
    }

    setUnlockedPrize(null);
    setClaimedCode(null);
    setClaimExpiresAt(null);
    setSubmitting(true);
    setSpinning(true);

    // Ask the server to roll the wheel and (for a discount) mint the code. The
    // client never picks the prize, so the outcome can't be forced.
    const spin = await spinWheel();
    if (!spin) {
      setError("Could not spin right now. Try again in a moment.");
      setSpinning(false);
      setSubmitting(false);
      return;
    }

    const prize = WHEEL_PRIZES.find((p) => p.id === spin.prizeId);
    const prizeIndex = WHEEL_PRIZES.findIndex((p) => p.id === spin.prizeId);
    if (!prize || prizeIndex < 0) {
      setError("Something went wrong. Try again.");
      setSpinning(false);
      setSubmitting(false);
      return;
    }

    // Now that we know the winning wedge, animate the disc to it.
    setRotation((current) => spinTarget(current, prizeIndex));

    // Capture the lead in parallel with the 5.2s spin. The code is already minted
    // server-side, so a lead-logging hiccup must NOT discard a real win — reveal
    // the prize regardless of the lead POST outcome.
    await Promise.allSettled([
      submitMysteryLead({
        email: email.trim(),
        discord: discord.trim(),
        path,
        source,
        prizeId: spin.prizeId,
      }),
      wait(SPIN_MS + 100),
    ]);

    sessionStorage.setItem(SESSION_KEY_CAPTURED, "1");
    if (spin.kind === "discount" && spin.code) {
      setClaimedCode(spin.code);
      setClaimExpiresAt(spin.expiresAt ?? null);
    }
    setSpinning(false);
    setUnlockedPrize(prize);
    setSubmitting(false);
  }

  const selectedPath = PATHS.find((item) => item.id === path) ?? PATHS[0];

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" role="presentation">
      <style>{`@keyframes mw-glow{0%,100%{opacity:.4}50%{opacity:.72}}@keyframes mw-pop{0%{transform:scale(.6)}60%{transform:scale(1.14)}100%{transform:scale(1)}}.mw-dialog select option{background:#0e1622;color:#e6edf6}.mw-field{width:100%;background:#0e1622;border:1px solid #202c3e;color:#f7fafc;border-radius:12px;outline:none;font-weight:600}.mw-field::placeholder{color:#5f6d83}.mw-field:focus{border-color:var(--accent);box-shadow:0 0 0 3px color-mix(in oklab,var(--accent) 22%,transparent)}.mw-field--error{border-color:#e5484d}`}</style>
      <button
        type="button"
        aria-label="Close mystery offer"
        className="absolute inset-0 cursor-pointer bg-black/70 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Mystery FiveM Coach by Quasar bonus"
        className="mw-dialog brand-accent relative grid w-full max-w-[880px] overflow-hidden rounded-[22px] md:grid-cols-[0.92fr_1.08fr]"
        style={{ ...ACCENT_VARS, background: DC.card, border: `1px solid ${DC.border}`, boxShadow: "0 40px 120px -20px rgba(0,0,0,0.8)" }}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 z-40 grid h-9 w-9 place-items-center rounded-full transition hover:text-white"
          style={{ border: `1px solid ${DC.fieldBorder}`, background: DC.field, color: DC.textFaint }}
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Left — the wheel on a darker radial stage */}
        <div
          className="relative grid place-items-center px-6 py-10 md:border-r"
          style={{ background: DC.panel, borderColor: DC.borderSoft }}
        >
          <Wheel rotation={rotation} spinning={spinning} result={unlockedPrize} />
        </div>

        {/* Right — capture form, then the prize + plan ladder */}
        <div className="flex flex-col justify-center p-7 md:p-11" style={{ color: DC.text }}>
          {unlockedPrize ? (
            <div className="animate-in fade-in zoom-in-95">
              <span
                className="inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.08em]"
                style={{ border: `1px solid ${GOLD_RING_STRONG}`, background: GOLD_SOFT, color: GOLD }}
              >
                <Sparkles className="h-3.5 w-3.5" />
                You won
              </span>
              <h2 className="mt-4 text-balance font-display text-[clamp(26px,3.6vw,34px)] font-extrabold leading-[1.06] tracking-tight" style={{ color: GOLD }}>
                {unlockedPrize.label}
              </h2>
              <p className="mt-3 max-w-[390px] text-[14px] leading-relaxed" style={{ color: DC.textMute }}>
                {unlockedPrize.detail}
              </p>

              {unlockedPrize.kind === "discount" && claimedCode ? (
                <div className="mt-5 rounded-xl px-4 py-3" style={{ border: "1px dashed color-mix(in oklab, var(--accent) 45%, transparent)", background: DC.field }}>
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-mono text-sm font-black tracking-tight" style={{ color: DC.text }}>
                      {claimedCode}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-tight" style={{ color: DC.textFaint }}>Use at checkout</span>
                  </div>
                  {claimExpiresAt ? (
                    <div className="mt-2 flex items-center gap-1.5 text-[11px] font-bold" style={{ color: "var(--accent-hover)" }}>
                      <Clock className="h-3.5 w-3.5 shrink-0" />
                      <Countdown expiresAt={claimExpiresAt} />
                    </div>
                  ) : null}
                </div>
              ) : (
                <p className="mt-5 inline-flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-bold" style={{ border: `1px solid ${DC.fieldBorder}`, background: DC.field, color: DC.text }}>
                  <Check className="h-4 w-4" style={{ color: "#3ad29f" }} />
                  We will send the {selectedPath.guide}.
                </p>
              )}

              {/* Path the lead toward a plan, the real conversion step. */}
              <div className="mt-6 border-t pt-5" style={{ borderColor: "color-mix(in oklab, var(--accent) 20%, transparent)" }}>
                <p className="text-[11px] font-extrabold uppercase tracking-[0.08em]" style={{ color: "var(--accent-hover)" }}>Become the best, with the best</p>
                <p className="mt-2 text-sm leading-relaxed" style={{ color: DC.textMute }}>
                  {unlockedPrize.kind === "discount"
                    ? "A code is a head start, not a finish line. The best FiveM servers get built one of three ways. Pick yours."
                    : "Your guide shows the what. Building the server is the how. Three ways to get there, from learning it to having us do it."}
                </p>
                <ul className="mt-3 space-y-2">
                  {PLAN_LADDER.map((p) => (
                    <li key={p.name} className="flex gap-2.5 text-sm leading-snug">
                      <span className="mt-0.5 font-extrabold" style={{ color: DC.text }}>{p.name}</span>
                      <span style={{ color: DC.textMute }}>{p.line}</span>
                    </li>
                  ))}
                </ul>
                <a
                  href="#pricing"
                  onClick={(e) => {
                    e.preventDefault();
                    goToPricing(onClose);
                  }}
                  className="mt-5 inline-flex h-12 w-full items-center justify-center rounded-full text-sm font-extrabold transition hover:-translate-y-0.5"
                  style={{ background: "linear-gradient(180deg, var(--accent-hover), var(--accent))", color: "#ffffff", boxShadow: "0 12px 28px -8px color-mix(in oklab, var(--accent) 55%, transparent)" }}
                >
                  {unlockedPrize.kind === "discount" ? "Use it on a plan" : "See the three plans"}
                </a>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <span
                className="inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.08em]"
                style={{ border: "1px solid color-mix(in oklab, var(--accent) 35%, transparent)", background: "color-mix(in oklab, var(--accent) 12%, transparent)", color: "var(--accent-hover)" }}
              >
                <Gift className="h-3.5 w-3.5" />
                Before you leave
              </span>
              <h2 className="mt-4 text-balance font-display text-[clamp(28px,4vw,38px)] font-extrabold leading-[1.05] tracking-tight" style={{ color: DC.text }}>
                Get a mystery<br />Academy bonus.
              </h2>
              <p className="mt-3.5 max-w-[380px] text-[14.5px] leading-relaxed" style={{ color: DC.textMute }}>
                Choose your path, drop your email, and spin to unlock a guide for your build or a real Academy bonus, from 10% up to a plan on us.
              </p>

              <label htmlFor="mystery-path" className="mb-2 mt-7 block text-[11px] font-extrabold uppercase tracking-[0.08em]" style={{ color: DC.textFaint }}>
                What are you building?
              </label>
              <div className="relative">
                <select
                  id="mystery-path"
                  value={path}
                  onChange={(event) => setPath(event.target.value as Path)}
                  className="mw-field h-12 appearance-none px-4 pr-10 text-sm"
                >
                  {PATHS.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: DC.textFaint }} />
              </div>

              <label htmlFor="mystery-email" className="mb-2 mt-5 block text-[11px] font-extrabold uppercase tracking-[0.08em]" style={{ color: DC.textFaint }}>
                Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: DC.textFaint }} />
                <input
                  ref={emailRef}
                  id="mystery-email"
                  type="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  className={`mw-field h-12 pl-11 pr-3 text-sm${error ? " mw-field--error" : ""}`}
                />
              </div>

              <label htmlFor="mystery-discord" className="mb-2 mt-5 block text-[11px] font-extrabold uppercase tracking-[0.08em]" style={{ color: DC.textFaint }}>
                Discord <span className="font-semibold normal-case tracking-normal" style={{ color: DC.textMute }}>(optional)</span>
              </label>
              <div className="relative">
                <DiscordIcon className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#76839a]" />
                <input
                  id="mystery-discord"
                  type="text"
                  autoComplete="off"
                  maxLength={40}
                  value={discord}
                  onChange={(event) => setDiscord(event.target.value)}
                  placeholder="yourdiscord"
                  className="mw-field h-12 pl-11 pr-3 text-sm"
                />
              </div>

              <p aria-live="polite" aria-atomic="true" className="mt-2.5 min-h-[1rem] text-[12.5px] font-semibold" style={{ color: "#f0888c" }}>{error ?? ""}</p>

              <button
                type="submit"
                disabled={submitting}
                className="mt-5 inline-flex h-12 w-full items-center justify-center rounded-full text-[15px] font-extrabold transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
                style={{ background: "linear-gradient(180deg, var(--accent-hover), var(--accent))", color: "#ffffff", boxShadow: "0 12px 28px -8px color-mix(in oklab, var(--accent) 55%, transparent)" }}
              >
                {submitting ? "Spinning…" : "Spin for my mystery bonus"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export function MysteryOfferPopup({ isAuthenticated = false }: { isAuthenticated?: boolean }) {
  const [openSource, setOpenSource] = useState<TriggerSource | null>(null);
  const triggeredRef = useRef(false);

  const shouldSuppress = useCallback(() => {
    if (isAuthenticated) return true;
    if (typeof window === "undefined") return true;
    if (sessionStorage.getItem(SESSION_KEY_SHOWN) === "1") return true;
    if (sessionStorage.getItem(SESSION_KEY_CAPTURED) === "1") return true;
    return false;
  }, [isAuthenticated]);

  const open = useCallback(
    (source: TriggerSource) => {
      if (triggeredRef.current || shouldSuppress()) return;
      triggeredRef.current = true;
      sessionStorage.setItem(SESSION_KEY_SHOWN, "1");
      setOpenSource(source);
    },
    [shouldSuppress],
  );

  useEffect(() => {
    if (shouldSuppress()) return;

    const dwellTimer = window.setTimeout(() => open("time_popup"), DWELL_DELAY_MS);

    function handleMouseLeave(event: MouseEvent) {
      if (event.clientY <= 5 && event.movementY < 0) open("exit_intent");
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "hidden") open("exit_intent");
    }

    document.addEventListener("mouseleave", handleMouseLeave);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.clearTimeout(dwellTimer);
      document.removeEventListener("mouseleave", handleMouseLeave);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [open, shouldSuppress]);

  if (!openSource) return null;

  return <MysteryOfferDialog source={openSource} onClose={() => setOpenSource(null)} />;
}

export function FooterMysterySignup() {
  const [email, setEmail] = useState("");
  const [open, setOpen] = useState(false);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim()) return;
    setOpen(true);
  }

  return (
    <>
      <div className="rounded-2xl border border-border bg-card p-6 shadow-[0_1px_0_rgba(255,255,255,0.03)_inset]">
        <p className="text-xs font-black uppercase tracking-tight text-brand">Builder digest</p>
        <p className="mt-2 text-[15px] font-semibold text-foreground">Monthly FiveM build notes and resource drops.</p>
        <form onSubmit={handleSubmit} className="mt-4 flex gap-2">
          <label htmlFor="footer-builder-digest-email" className="sr-only">
            Email for Builder digest
          </label>
          <input
            id="footer-builder-digest-email"
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            className="min-w-0 flex-1 rounded-xl border border-input bg-background px-3 py-2 text-xs font-semibold text-foreground outline-none placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/20"
          />
          <button
            type="submit"
            className="rounded-xl bg-accent px-3 py-2 text-xs font-black text-accent-foreground transition-[background-color] duration-200 hover:bg-accent-hover"
          >
            Subscribe
          </button>
        </form>
        <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">
          Occasional FiveM build notes. No fake countdowns. Unsubscribe anytime.
        </p>
      </div>

      {open ? <MysteryOfferDialog source="footer_form" initialEmail={email} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

