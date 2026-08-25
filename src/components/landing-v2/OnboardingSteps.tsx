"use client";
/* ===== After You Join, animated, GTAV-route-inspired stepper ===== */
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ScanSearch, Route, Hammer, Rocket as RocketGlyph, type LucideProps } from "@/components/icons";
import { Icon } from "./icons";
import { SectionIntro } from "./SectionIntro";
import RocketIcon from "@/components/ui/rocket-icon";
import TriangleAlertIcon from "@/components/ui/triangle-alert-icon";
import { PlayOnMount } from "@/components/ui/icon-on-mount";

/* Every visible string comes from the `onboarding.steps.*` messages; this array
   only carries the step number and its glyph. It used to duplicate the copy in
   English here as well, which drifted from the rendered text (step 3 still said
   "stay on it until your server actually works" after PR1 removed that promise). */
interface Step {
  n: number;
  glyph: ComponentType<LucideProps>;
}

const STEPS: Step[] = [
  { n: 1, glyph: ScanSearch },
  { n: 2, glyph: Route },
  { n: 3, glyph: Hammer },
  { n: 4, glyph: RocketGlyph },
];

export function OnboardingSteps() {
  const t = useTranslations("onboarding");
  const sectionRef = useRef<HTMLElement | null>(null);
  const [active, setActive] = useState(-1);

  // One-shot IO: triggers the step-reveal sequence once section enters view.
  useEffect(() => {
    if (!sectionRef.current) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setActive(STEPS.length - 1);
      return;
    }
    let timer: number | undefined;
    const io = new IntersectionObserver((entries) => {
      entries.forEach(e => {
        if (e.isIntersecting) {
          let i = 0;
          const tick = () => {
            setActive(i);
            i += 1;
            if (i <= STEPS.length) timer = window.setTimeout(tick, 520);
          };
          tick();
          io.disconnect();
        }
      });
    }, { threshold: 0.25 });
    io.observe(sectionRef.current);
    return () => {
      io.disconnect();
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, []);

  // Persistent IO: pause stp__pulse and v-diag__beam while off-screen.
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      sectionRef.current?.classList.add("in-view");
      return;
    }
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          el.classList.toggle("in-view", e.isIntersecting);
        });
      },
      { rootMargin: "120px 0px 120px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const visuals: ReactNode[] = [<VDiagnose key="d" />, <VRoadmap key="r" />, <VBuild key="b" />, <VLaunch key="l" />];

  return (
    <section id="process" ref={sectionRef} style={{ contentVisibility: "auto", containIntrinsicSize: "0 800px" }}>
      <div className="spotlight" />
      <div className="wrap">
        <SectionIntro
          eyebrow={t("eyebrow")}
          title={t("heading")}
          description={t("subhead")}
        />

        <div className="stp">
          {/* Cyberpunk pulse connector line */}
          <svg className="stp__route" viewBox="0 0 1000 12" preserveAspectRatio="none" aria-hidden>
            <defs>
              <linearGradient id="stp-pulse-grad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%"  stopColor="var(--orange)" stopOpacity="0"/>
                <stop offset="40%" stopColor="var(--orange)" stopOpacity="0"/>
                <stop offset="50%" stopColor="var(--orange-hi)" stopOpacity="1"/>
                <stop offset="60%" stopColor="var(--orange)" stopOpacity="0"/>
                <stop offset="100%" stopColor="var(--orange)" stopOpacity="0"/>
              </linearGradient>
              <filter id="stp-glow" x="-10%" y="-200%" width="120%" height="500%">
                <feGaussianBlur stdDeviation="2" result="blur"/>
                <feMerge>
                  <feMergeNode in="blur"/>
                  <feMergeNode in="SourceGraphic"/>
                </feMerge>
              </filter>
            </defs>
            {/* Base dashed rail */}
            <line x1="0" y1="6" x2="1000" y2="6" stroke="var(--border-strong)" strokeWidth="1" strokeDasharray="6 5" opacity="0.4"/>
            {/* Filled progress segment (orange) */}
            <line
              x1="0" y1="6" x2="1000" y2="6"
              stroke="var(--orange)" strokeWidth="2"
              strokeLinecap="round"
              strokeDasharray="1000"
              strokeDashoffset={1000 - ((Math.max(0, active) / STEPS.length) * 1000)}
              filter="url(#stp-glow)"
              style={{ transition: "stroke-dashoffset 800ms cubic-bezier(.2,.7,.2,1)" }}
            />
            {/* Accent companion glow line */}
            <line
              x1="0" y1="6" x2="1000" y2="6"
              stroke="var(--orange-hi)" strokeWidth="1"
              strokeLinecap="round"
              strokeDasharray="1000"
              strokeDashoffset={1000 - ((Math.max(0, active) / STEPS.length) * 1000)}
              opacity="0.6"
              style={{ transition: "stroke-dashoffset 1000ms cubic-bezier(.2,.7,.2,1)", mixBlendMode: "screen" }}
            />
            {/* Traveling pulse, bright moving segment. CSS-keyframe only:
                SMIL ignores prefers-reduced-motion, this rect is covered by
                the reduced-motion block below. */}
	            <rect
	              x="0" y="2" width="1000" height="8"
	              fill="url(#stp-pulse-grad)"
	              className="stp__pulse"
	            />
          </svg>

          {STEPS.map((s, i) => {
            const isActive = active >= i;
            const isCurrent = active === i;
            const Glyph = s.glyph;
            return (
              <div key={s.n} className={"stp-card" + (isActive ? " is-active" : "") + (isCurrent ? " is-current" : "")}>
                <div className="stp-card__top">
                  <div className="stp-card__node">
                    <span className="stp-card__waypoint">
                      <Glyph aria-hidden size={15} strokeWidth={2} />
                    </span>
                    <span className="stp-card__ring" aria-hidden/>
                  </div>
                  <span className="t-mono stp-card__step">
                    {String(s.n).padStart(2, "0")}<span className="stp-card__step-total">/0{STEPS.length}</span>
                  </span>
                  <span className="t-mono stp-card__day">{t(`steps.step${s.n}.day`)}</span>
                </div>

                <div className="stp-card__visual">{visuals[i]}</div>

                <h3 className="stp-card__title">{t(`steps.step${s.n}.title`)}</h3>
                <p className="stp-card__body">{t(`steps.step${s.n}.body`)}</p>

                {/* PR3: the trailing arrow was decoration only (it pointed at
                    nothing), so the outcome chip now ends on the outcome. */}
                <div className="stp-card__outcome">
                  <span className="stp-card__outcome-dot"/>
                  <span>{t(`steps.step${s.n}.outcome`)}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <style>{`
        .stp {
          position: relative;
          display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px;
        }
        @media (max-width: 1024px) { .stp { grid-template-columns: 1fr 1fr; } }
        @media (max-width: 560px)  { .stp { grid-template-columns: 1fr; } }

        .stp__route {
          position: absolute; top: 78px; left: 12%; right: 12%; height: 12px;
          z-index: 0; pointer-events: none;
          filter: drop-shadow(0 0 8px color-mix(in oklab, var(--orange) 35%, transparent));
        }
	        @media (max-width: 1024px) { .stp__route { display: none; } }
	        .stp__pulse { animation: stp-pulse-travel 2.8s linear infinite; animation-play-state: paused; }
	        /* motion-for-everyone: was gated on no-preference, now unconditional */
	          #process.in-view .stp__pulse { animation-play-state: running; }
	        @keyframes stp-pulse-travel {
	          0%   { transform: translateX(-100%); }
	          100% { transform: translateX(100%); }
        }

        .stp-card {
          position: relative; z-index: 1;
          padding: 24px 22px 20px;
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: var(--r-xl);
          box-shadow: var(--shadow-card);
          display: flex; flex-direction: column; gap: 14px;
          transition:
            border-color var(--dur-ui) ease,
            transform var(--dur-ui) cubic-bezier(.2,.7,.2,1),
            box-shadow var(--dur-ui) ease;
        }
        .stp-card.is-active {
          border-color: color-mix(in oklab, var(--orange) 28%, transparent);
          transform: translateY(-4px);
          box-shadow: var(--shadow-card), var(--shadow-lift);
        }

        .stp-card__top {
          display: flex; align-items: center; gap: 10px;
        }
        .stp-card__node {
          position: relative;
          width: 44px; height: 44px;
          display: grid; place-items: center;
          flex: none;
        }
        /* GTAV-style waypoint marker, diamond rotated 45°, now holds a step glyph */
        .stp-card__waypoint {
          width: 34px; height: 34px;
          display: grid; place-items: center;
          background: var(--surface-2);
          border: 1.5px solid var(--border-strong);
          transform: rotate(45deg);
          color: var(--text-mute);
          transition: background-color var(--dur-ui) ease, color var(--dur-ui) ease, border-color var(--dur-ui) ease;
          position: relative; z-index: 1;
          border-radius: var(--r-xs);
        }
        /* counter-rotate the glyph so it stays upright inside the diamond */
        .stp-card__waypoint > svg { transform: rotate(-45deg); }
        .stp-card.is-active .stp-card__waypoint {
          background: var(--orange); color: var(--orange-fg);
          border-color: var(--orange);
        }
        /* ordered step counter, sequence cue beside the glyph */
        .stp-card__step {
          font-size: 11px; font-weight: 700; letter-spacing: 0;
          color: var(--text-mute); line-height: 1;
          transition: color var(--dur-ui) ease;
        }
        .stp-card.is-active .stp-card__step { color: var(--orange-text); }
        .stp-card__step-total { color: var(--text-dim); font-weight: 600; }
        .stp-card__day { margin-left: auto; }
        .stp-card__ring {
          position: absolute; inset: 0;
          transform: scale(0.5);
          opacity: 0;
          transition: opacity var(--dur-ui) ease, transform var(--dur-ui) cubic-bezier(.2,.7,.2,1);
          pointer-events: none;
        }
        .stp-card.is-current .stp-card__ring {
          opacity: 1; transform: scale(1);
        }
        .stp-card.is-current .stp-card__ring::after {
          content: "";
          position: absolute; inset: 0;
          background: radial-gradient(closest-side, color-mix(in oklab, var(--orange) 40%, transparent), transparent 70%);
          animation: stp-pulse 2s ease-out infinite;
          animation-play-state: paused;
          border-radius: var(--r-pill);
        }
        /* motion-for-everyone: was gated on no-preference, now unconditional */
          #process.in-view .stp-card.is-current .stp-card__ring::after { animation-play-state: running; }
        @keyframes stp-pulse {
          0%   { transform: scale(0.7); opacity: 0.9; }
          70%  { transform: scale(1.5); opacity: 0; }
          100% { transform: scale(1.5); opacity: 0; }
        }
        .stp-card__day {
          font-size: 10px; color: var(--text-dim); letter-spacing: 0; text-transform: uppercase;
        }

        .stp-card__visual {
          position: relative;
          margin: 4px 0 2px;
          height: 132px;
          border-radius: var(--r-md);
          background:
            radial-gradient(120% 80% at 50% 0%, color-mix(in oklab, var(--orange) 6%, transparent), transparent 65%),
            var(--surface-2);
          border: 1px solid var(--border);
          overflow: hidden;
        }
        .stp-card.is-active .stp-card__visual {
          background:
            radial-gradient(120% 80% at 50% 0%, var(--orange-soft), transparent 60%),
            var(--surface-2);
        }

        .stp-card__title {
          font-family: var(--font-display); font-weight: 700;
          font-size: 22px; letter-spacing: -0.018em;
          margin: 0;
        }
        .stp-card__body { color: var(--text-mute); font-size: 13.5px; line-height: 1.55; margin: 0; }

        .stp-card__outcome {
          margin-top: auto; padding-top: 14px;
          border-top: 1px dashed var(--border);
          display: flex; align-items: center; gap: 8px;
          font-family: var(--font-mono); font-size: 10.5px;
          letter-spacing: 0; text-transform: uppercase;
          color: var(--text-dim);
        }
        .stp-card.is-active .stp-card__outcome { color: var(--success); }
        .stp-card__outcome-dot {
          width: 6px; height: 6px; border-radius: var(--r-pill); background: var(--text-dim);
          transition: background-color var(--dur-ui) ease;
        }
        .stp-card.is-active .stp-card__outcome-dot {
          background: var(--success); box-shadow: 0 0 6px var(--success);
        }

        @media (prefers-reduced-motion: reduce) {
          #process .stp__pulse,
          #process .stp-card.is-current .stp-card__ring::after,
          #process .v-diag__beam,
          #process .v-build__pulse::after,
          #process .v-launch__star,
          #process .v-launch__trail,
          #process .v-launch__rocket {
            animation: none !important;
          }
          #process .stp-card,
          #process .stp-card__waypoint,
          #process .stp-card__step,
          #process .stp-card__ring,
          #process .stp-card__outcome-dot,
          #process .v-diag__row,
          #process .v-road__wp,
          #process .v-build__b {
            animation: none !important;
            transition: none !important;
          }
          #process .v-diag__row,
          #process .v-road__wp,
          #process .v-build__b {
            opacity: 1 !important;
            transform: none !important;
          }
        }
      `}</style>
    </section>
  );
}

/* ===== Animated mini visuals, GTAV-inspired but premium ===== */

/* 01 Diagnose, server stack with scanning beam */
function VDiagnose() {
  return (
    <div className="v v-diag">
      {/* mock resource rows being scanned */}
      <div className="v-diag__list">
        {[
          { l: "qb-core",      ok: true },
          { l: "advanced-jobs", ok: false },
          { l: "ren-housing",   ok: false },
          { l: "extra-cars",    ok: true },
        ].map((r, i) => (
          <div key={r.l} className={"v-diag__row" + (r.ok ? "" : " is-bad")} style={{ animationDelay: (i * 140) + "ms" }}>
            <span className="v-diag__dot"/>
            <span className="v-diag__l">{r.l}</span>
            {!r.ok && <PlayOnMount icon={TriangleAlertIcon} size={16} className="cursor-default" />}
          </div>
        ))}
      </div>
      {/* scan beam */}
      <div className="v-diag__beam" aria-hidden/>
      {/* corner brackets */}
      <span className="v-corner v-corner--tl"/>
      <span className="v-corner v-corner--tr"/>
      <span className="v-corner v-corner--bl"/>
      <span className="v-corner v-corner--br"/>

      <style>{`
        .v { position: relative; width: 100%; height: 100%; padding: 14px; }
        .v-diag__list { display: flex; flex-direction: column; gap: 5px; position: relative; z-index: 1; }
        .v-diag__row {
          display: grid; grid-template-columns: 6px 1fr auto; gap: 8px; align-items: center;
          padding: 6px 8px; border-radius: var(--r-xs);
          background: var(--surface); border: 1px solid var(--border);
          font-family: var(--font-mono); font-size: 11px;
          opacity: 0;
          animation: v-row-in 480ms cubic-bezier(.2,.7,.2,1) forwards;
        }
        .v-diag__row.is-bad { border-color: color-mix(in oklab, var(--danger) 30%, transparent); }
        .v-diag__row.is-bad svg { color: var(--danger); }
        @keyframes v-row-in { from { opacity: 0; transform: translateX(-6px); } to { opacity: 1; transform: none; } }
        .v-diag__dot { width: 6px; height: 6px; border-radius: var(--r-pill); background: var(--text-dim); }
        .v-diag__row.is-bad .v-diag__dot { background: var(--danger); }
        .v-diag__l { color: var(--text); }
	        .v-diag__beam {
	          position: absolute; inset: 0 8px;
	          background: linear-gradient(180deg, transparent 0%, transparent 35%, color-mix(in oklab, var(--orange) 35%, transparent) 50%, transparent 65%, transparent 100%);
	          pointer-events: none;
	          transform: translate3d(0, -100%, 0);
	          animation: v-diag-scan 2.4s ease-in-out infinite;
	          animation-play-state: paused;
	        }
	        /* motion-for-everyone: was gated on no-preference, now unconditional */
	          #process.in-view .v-diag__beam { animation-play-state: running; }
	        @keyframes v-diag-scan {
	          0%, 100% { transform: translate3d(0, -100%, 0); opacity: 0; }
	          50%      { opacity: 1; }
	          90%      { transform: translate3d(0, 100%, 0); }
	        }
        .v-corner {
          position: absolute; width: 10px; height: 10px;
          border: 2px solid var(--orange);
          pointer-events: none;
        }
        .v-corner--tl { top: 6px; left: 6px;  border-right: 0; border-bottom: 0; }
        .v-corner--tr { top: 6px; right: 6px; border-left: 0;  border-bottom: 0; }
        .v-corner--bl { bottom: 6px; left: 6px;  border-right: 0; border-top: 0; }
        .v-corner--br { bottom: 6px; right: 6px; border-left: 0;  border-top: 0; }
      `}</style>
    </div>
  );
}

/* 02 Roadmap, GTAV minimap with waypoints + drawing route */
function VRoadmap() {
  return (
    <div className="v v-road">
      <svg viewBox="0 0 240 130" preserveAspectRatio="none" className="v-road__map">
        <defs>
          <pattern id="vroad-grid" width="14" height="14" patternUnits="userSpaceOnUse">
            <path d="M0 14 L14 14 M14 0 L14 14" stroke="var(--border)" strokeWidth="0.6"/>
          </pattern>
        </defs>
        <rect width="240" height="130" fill="url(#vroad-grid)"/>
        {/* main roads */}
        <line x1="0" y1="80" x2="240" y2="80" stroke="var(--border-strong)" strokeWidth="1.2"/>
        <line x1="120" y1="0" x2="120" y2="130" stroke="var(--border-strong)" strokeWidth="1.2"/>
        {/* The route is static product evidence, not a simulated live journey. */}
        <path
          d="M18 108 L60 108 L60 60 L130 60 L130 22 L222 22"
          stroke="var(--orange)" strokeWidth="2.4" fill="none"
          strokeLinecap="round" strokeLinejoin="round"
        />
        <circle cx="222" cy="22" r="3" fill="var(--orange-hi)" />
        {/* waypoints */}
        {[
          { x: 18, y: 108, l: "A" },
          { x: 60, y: 60,  l: "B" },
          { x: 130, y: 22, l: "C" },
          { x: 222, y: 22, l: "X" },
        ].map((w, i) => (
          <g key={i} style={{ animationDelay: (i * 150 + 600) + "ms" }} className="v-road__wp">
            <circle cx={w.x} cy={w.y} r="7" fill="var(--surface)" stroke="var(--orange)" strokeWidth="2"/>
            <text x={w.x} y={w.y + 3.5} textAnchor="middle" fontFamily="var(--font-mono)" fontSize="8" fontWeight="700" fill="var(--orange-text)">{w.l}</text>
          </g>
        ))}
      </svg>
      <style>{`
        .v-road { padding: 0; }
        .v-road__map { width: 100%; height: 100%; display: block; }
        .v-road__wp {
          opacity: 0;
          animation: v-road-wp 360ms cubic-bezier(.2,.7,.2,1) forwards;
        }
        @keyframes v-road-wp { to { opacity: 1; } }
      `}</style>
    </div>
  );
}

/* 03 Build, assembling stack blocks with framework chips */
function VBuild() {
  const blocks = [
    { l: "qb-core",        c: "var(--qbcore)", state: "done" },
    { l: "qb-banking",     c: "var(--qbcore)", state: "done" },
    { l: "qb-housing",     c: "var(--orange)", state: "doing" },
    { l: "tebex-bridge",   c: "var(--tebex)", state: "next" },
  ];
  return (
    <div className="v v-build">
      <div className="v-build__stack">
        {blocks.map((b, i) => (
          <div key={b.l} className={"v-build__b is-" + b.state} style={{ animationDelay: (i * 220) + "ms" }}>
            <span className="v-build__mark" style={{ background: b.c }} />
            <span className="v-build__l">{b.l}</span>
            {b.state === "done" && <Icon.Check />}
            {b.state === "doing" && <span className="v-build__pulse"/>}
          </div>
        ))}
      </div>
      <style>{`
        .v-build__stack {
          display: flex; flex-direction: column; gap: 4px;
          padding: 12px 14px;
          position: relative; z-index: 1;
        }
        .v-build__b {
          display: grid; grid-template-columns: 8px 1fr auto; gap: 8px; align-items: center;
          padding: 6px 9px; border-radius: var(--r-xs);
          background: var(--surface); border: 1px solid var(--border);
          font-family: var(--font-mono); font-size: 11px;
          opacity: 0; transform: translateY(8px);
          animation: v-build-in 460ms cubic-bezier(.2,.7,.2,1) forwards;
        }
        @keyframes v-build-in { to { opacity: 1; transform: none; } }
        .v-build__b.is-done svg { color: var(--success); }
        .v-build__b.is-doing { border-color: color-mix(in oklab, var(--orange) 35%, transparent); }
        .v-build__b.is-next  { opacity: 0.45; }
        .v-build__mark { width: 8px; height: 8px; border-radius: 2px; }
	        .v-build__pulse {
	          position: relative;
	          width: 8px; height: 8px; border-radius: var(--r-pill); background: var(--orange);
	        }
	        .v-build__pulse::after {
	          content: "";
	          position: absolute; inset: -5px;
	          border-radius: inherit;
	          border: 1px solid color-mix(in oklab, var(--accent) 50%, transparent);
	          animation: v-build-pulse 1.4s ease-out infinite;
	        }
	        @keyframes v-build-pulse {
	          0%   { transform: scale(0.4); opacity: 0.75; }
	          70%  { transform: scale(1.35); opacity: 0; }
	          100% { transform: scale(1.35); opacity: 0; }
	        }
      `}</style>
    </div>
  );
}

/* 04 Launch, rocket trail + live player count + GTAV "MISSION COMPLETE" subtle */
function VLaunch() {
  const t = useTranslations("onboarding");
  return (
    <div className="v v-launch">
      {/* night sky stars */}
      {Array.from({ length: 14 }).map((_, i) => (
        <span key={i} className="v-launch__star" style={{
          top: `${(i * 17) % 80}%`,
          left: `${(i * 41) % 100}%`,
          animationDelay: `${(i * 0.21) % 2.5}s`,
        }} />
      ))}

      {/* trail */}
      <div className="v-launch__trail" aria-hidden/>
      {/* rocket / bolt */}
      <div className="v-launch__rocket">
        <PlayOnMount icon={RocketIcon} size={24} />
      </div>

      {/* stat */}
      <div className="v-launch__stat">
        <span className="v-launch__live">
          <span className="v-launch__live-dot"/>
          {t("launch.live")}
        </span>
        <span className="v-launch__count">
          {t("launch.full")}
          <span className="v-launch__label">{t("launch.lobby")}</span>
        </span>
      </div>

      <style>{`
        .v-launch { position: relative; padding: 12px 14px; overflow: hidden; }
        .v-launch__star {
          position: absolute;
          width: 2px; height: 2px; border-radius: var(--r-pill); background: rgba(255,255,255,0.7);
          animation: v-launch-twinkle 3.6s ease-in-out infinite;
        }
        [data-theme="light"] .v-launch__star { background: rgba(11,12,17,0.45); }
        @keyframes v-launch-twinkle {
          0%, 100% { opacity: 0.2; transform: scale(0.8); }
          50%      { opacity: 1;   transform: scale(1.1); }
        }
        .v-launch__trail {
          position: absolute; left: 14px; right: 50%; bottom: 30px;
          height: 4px; transform-origin: left;
          background: linear-gradient(90deg, transparent, var(--orange));
          border-radius: 4px;
          animation: v-launch-trail 2.2s ease-in-out infinite;
        }
        @keyframes v-launch-trail {
          0%   { transform: scaleX(0); opacity: 0; }
          30%  { opacity: 1; }
          100% { transform: scaleX(1.2); opacity: 0; }
        }
        .v-launch__rocket {
          position: absolute; right: 20px; top: 22px;
          width: 30px; height: 30px; border-radius: var(--r-sm);
          display: grid; place-items: center;
          background: linear-gradient(180deg, var(--orange), color-mix(in oklab, var(--orange) 70%, transparent));
          color: var(--orange-fg);
          box-shadow: 0 0 24px color-mix(in oklab, var(--orange) 60%, transparent);
          animation: v-launch-bob 3s ease-in-out infinite;
        }
        @keyframes v-launch-bob {
          0%, 100% { transform: translateY(0) rotate(-4deg); }
          50%      { transform: translateY(-3px) rotate(4deg); }
        }
        .v-launch__stat {
          position: absolute; left: 14px; bottom: 14px;
          display: flex; flex-direction: column; gap: 4px;
        }
        .v-launch__live {
          display: inline-flex; align-items: center; gap: 5px;
          padding: 2px 7px; border-radius: 4px;
          background: color-mix(in oklab, var(--success) 14%, transparent);
          color: var(--success);
          font-family: var(--font-mono); font-size: 9px; font-weight: 700;
          letter-spacing: 0;
          width: fit-content;
        }
        .v-launch__live-dot {
          width: 5px; height: 5px; border-radius: var(--r-pill); background: var(--success);
          box-shadow: 0 0 4px var(--success);
        }
        .v-launch__count {
          font-family: var(--font-display); font-weight: 700; font-size: 26px;
          letter-spacing: -0.025em; color: var(--text);
          display: inline-flex; align-items: baseline; gap: 6px;
        }
	        .v-launch__label {
	          font-family: var(--font-mono); font-size: 9px;
	          color: var(--text-dim); letter-spacing: 0;
	        }
	        /* motion-for-everyone: reduced-motion suppression removed */
	      `}</style>
    </div>
  );
}

export default OnboardingSteps;
