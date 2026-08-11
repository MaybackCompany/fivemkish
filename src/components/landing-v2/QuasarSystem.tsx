"use client";
/* ===== What Quasar Actually Does, bento with embedded mini-UIs ===== */

import Image from "next/image";
import { useTranslations } from "next-intl";
import { Icon, FrameworkChip, type IconKey } from "./icons";
import { SectionIntro } from "./SectionIntro";

export function QuasarSystem() {
  const t = useTranslations("quasarSystem");
  return (
    <section id="system" style={{ contentVisibility: "auto", containIntrinsicSize: "0 800px" }}>
      <div className="spotlight" />
      <div className="wrap">
        <SectionIntro
          eyebrow={t("section.eyebrow")}
          title={t("section.title")}
          description={t("section.description")}
        />

        <div className="bento">
          {/* Roadmap, feature */}
          <article className="b b--feat b--tilt">
            <BentoHead icon="Map" title={t("cards.roadmap.title")} feat />
            <p>{t("cards.roadmap.description")}</p>
            <div className="b__mini b-roadmap">
              <BMiniRoadmap />
            </div>
          </article>

          {/* Build skills */}
          <article className="b b--tilt">
            <BentoHead icon="Terminal" title={t("cards.buildSkills.title")} />
            <p>{t("cards.buildSkills.description")}</p>
            <div className="b__mini">
              <BMiniLearning />
            </div>
          </article>

          {/* Guidance */}
          <article className="b b--tilt">
            <BentoHead icon="Headset" title={t("cards.guidance.title")} />
            <p>{t("cards.guidance.description")}</p>
            <div className="b__mini">
              <BMiniGuidance />
            </div>
          </article>

          {/* Execution */}
          <article className="b b--tilt">
            <BentoHead icon="Wrench" title={t("cards.execution.title")} />
            <p>{t("cards.execution.description")}</p>
            <div className="b__mini">
              <BMiniExecution />
            </div>
          </article>

          {/* Monetization */}
          <article className="b b--tilt">
            <BentoHead icon="Coin" title={t("cards.monetization.title")} />
            <p>{t("cards.monetization.description")}</p>
            <div className="b__mini">
              <BMiniMonetize />
            </div>
          </article>

          {/* Optimization */}
          <article className="b b--tilt">
            <BentoHead icon="Gauge" title={t("cards.optimization.title")} />
            <p>{t("cards.optimization.description")}</p>
            <div className="b__mini">
              <BMiniPerf />
            </div>
          </article>
        </div>

        {/* PR3: ties the two dimensions together — WHAT you need help with (the six
            cards above) x HOW MUCH help you want (the three ways, next section).
            Without it the grid reads as a flat list of everything we do. */}
        <p className="sys-bridge reveal">{t("section.bridge")}</p>
      </div>

      <style>{`
        .bento {
          display: grid; gap: 14px;
          grid-template-columns: repeat(3, 1fr);
          grid-auto-rows: minmax(300px, auto);
        }
        @media (max-width: 960px) {
          .bento { grid-template-columns: 1fr 1fr; }
        }
        @media (max-width: 560px) { .bento { grid-template-columns: 1fr; } }

        .b {
          position: relative;
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: var(--r-2xl);
          padding: 22px 22px 0;
          box-shadow: var(--shadow-card);
          transition: border-color var(--dur-tap) ease, transform var(--dur-tap) ease;
          display: flex; flex-direction: column;
          overflow: hidden;
        }
        .b:hover { border-color: var(--border-strong); transform: translateY(-2px); }
        .b.b--feat {
          background:
            radial-gradient(120% 60% at 0% 0%, var(--orange-soft), transparent 50%),
            var(--surface);
          border-color: color-mix(in oklab, var(--orange) 28%, transparent);
        }
        .b > p { color: var(--text-mute); font-size: 14px; line-height: 1.55; margin: 4px 0 0; max-width: 380px; }
        .b__mini { margin-top: 16px; flex: 1; display: flex; align-items: flex-end; min-height: 130px; }

        .sys-bridge {
          margin: 22px auto 0; max-width: 62ch; text-align: center;
          font-size: 14.5px; line-height: 1.6; color: var(--text);
        }
      `}</style>
    </section>
  );
}

export default QuasarSystem;

interface BentoHeadProps { icon: IconKey; title: string; feat?: boolean }

function BentoHead({ icon, title, feat }: BentoHeadProps) {
  const I = Icon[icon];
  return (
    <div className="bh">
      <span className={"bh__icon" + (feat ? " bh__icon--feat" : "")}><I /></span>
      <h3 className="t-h2" style={{ fontSize: 20 }}>{title}</h3>
      <style>{`
        .bh { display: flex; align-items: center; gap: 12px; margin-bottom: 8px; }
        .bh__icon {
          width: 36px; height: 36px; border-radius: var(--r-md);
          display: grid; place-items: center;
          background: linear-gradient(180deg, color-mix(in oklab, var(--orange) 30%, transparent), color-mix(in oklab, var(--orange) 10%, transparent));
          color: #fff;
          border: 1px solid color-mix(in oklab, var(--orange) 45%, transparent);
          box-shadow: 0 0 18px color-mix(in oklab, var(--orange) 25%, transparent);
        }
        [data-theme="light"] .bh__icon { color: var(--orange-fg); }
        .bh__icon--feat {
          background: linear-gradient(180deg, color-mix(in oklab, var(--orange) 40%, transparent), color-mix(in oklab, var(--orange) 15%, transparent));
          border-color: color-mix(in oklab, var(--orange) 55%, transparent);
          box-shadow: 0 0 22px color-mix(in oklab, var(--orange) 35%, transparent);
        }
      `}</style>
    </div>
  );
}

/* ----- Mini visuals per card ----- */
function BMiniRoadmap() {
  const t = useTranslations("quasarSystem");
  const steps: Array<{ l: string; done: boolean; active?: boolean }> = [
    { l: t("roadmapMini.steps.audit"),   done: true },
    { l: t("roadmapMini.steps.plan"),    done: true },
    { l: t("roadmapMini.steps.build"),   done: false, active: true },
    { l: t("roadmapMini.steps.review"),  done: false },
    { l: t("roadmapMini.steps.launch"),  done: false },
  ];
  return (
    <div className="b-rm">
      <div className="b-rm__track">
        <div className="b-rm__line" />
        <div className="b-rm__progress" style={{ width: "45%" }} />
        {steps.map((s) => (
          <div key={s.l} className={"b-rm__node" + (s.done ? " is-done" : "") + (s.active ? " is-active" : "")}>
            <span className="b-rm__dot">{s.done && <Icon.Check />}</span>
            <span className="b-rm__label">{s.l}</span>
          </div>
        ))}
      </div>
      <div className="b-rm__chips">
        <FrameworkChip framework="QBCore" size="sm" />
        <span className="chip">{t("roadmapMini.economyChip")}</span>
        <FrameworkChip framework="Tebex" size="sm" />
      </div>
      <style>{`
        .b-rm { width: 100%; padding-bottom: 18px; }
        .b-rm__track {
          position: relative; display: flex; justify-content: space-between; align-items: flex-start;
          padding: 6px 4px 0; margin-bottom: 16px;
        }
        .b-rm__line {
          position: absolute; left: 14px; right: 14px; top: 14px; height: 2px;
          background: var(--surface-3); border-radius: 2px;
        }
        .b-rm__progress {
          position: absolute; left: 14px; top: 14px; height: 2px;
          background: var(--orange); border-radius: 2px;
        }
        .b-rm__node {
          position: relative; display: flex; flex-direction: column; align-items: center; gap: 8px;
          flex: 1; min-width: 0;
        }
        .b-rm__dot {
          width: 18px; height: 18px; border-radius: var(--r-pill);
          display: grid; place-items: center;
          background: var(--surface-3); border: 2px solid var(--surface);
          color: var(--orange-fg); position: relative; z-index: 1;
        }
        .b-rm__node.is-done .b-rm__dot {
          background: var(--orange); color: var(--orange-fg);
        }
        .b-rm__node.is-active .b-rm__dot {
          background: var(--orange); color: var(--orange-fg);
          box-shadow: 0 0 0 4px color-mix(in oklab, var(--orange) 18%, transparent);
        }
        .b-rm__label {
          font-family: var(--font-mono); font-size: 9.5px; letter-spacing: 0;
          text-transform: uppercase; color: var(--text-dim);
        }
        .b-rm__node.is-active .b-rm__label,
        .b-rm__node.is-done .b-rm__label { color: var(--text-mute); }
        .b-rm__chips { display: flex; gap: 6px; flex-wrap: wrap; }
      `}</style>
    </div>
  );
}

function BMiniLearning() {
  const t = useTranslations("quasarSystem");
  const stepChip = t("learningMini.stepChip");
  const lessons = [
    { n: "01", t: t("learningMini.lessons.qbcoreSetup"), chip: stepChip },
    { n: "02", t: t("learningMini.lessons.conflictCleanup"), chip: stepChip },
    { n: "03", t: t("learningMini.lessons.tebexLaunch"), chip: stepChip },
  ];
  return (
    <div className="b-ln">
      {lessons.map((l, i) => (
        <div key={l.n} className="b-ln__row" style={{ animationDelay: (i * 80) + "ms" }}>
          <span className="b-ln__n t-mono">{l.n}</span>
          <span className="b-ln__t">{l.t}</span>
          <span className="chip" style={{ padding: "2px 7px" }}>{l.chip}</span>
        </div>
      ))}
      <style>{`
        .b-ln { width: 100%; display: flex; flex-direction: column; gap: 6px; padding-bottom: 18px; }
        .b-ln__row {
          display: grid; grid-template-columns: auto 1fr auto; gap: 10px; align-items: center;
          padding: 8px 10px; border-radius: var(--r-sm);
          background: var(--surface-2); border: 1px solid var(--border);
          font-size: 12.5px;
          animation: fade-up 500ms cubic-bezier(.2,.7,.2,1) both;
        }
        .b-ln__n { color: var(--text-dim); font-size: 10px; }
        .b-ln__t { font-weight: 500; }
        @keyframes fade-up { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
      `}</style>
    </div>
  );
}

function BMiniGuidance() {
  const t = useTranslations("quasarSystem");
  return (
    <div className="b-gd">
      <div className="b-gd__msg b-gd__msg--in">
        {t("guidanceMini.incoming")}
      </div>
      <div className="b-gd__msg b-gd__msg--out">
        {t("guidanceMini.outgoing")}
        <span className="b-gd__by">Kishi</span>
      </div>
      <span className="b-gd__typing"><span/><span/><span/></span>

      <style>{`
        .b-gd { width: 100%; display: flex; flex-direction: column; gap: 6px; padding-bottom: 16px; }
        .b-gd__msg {
          font-size: 12.5px; padding: 8px 10px; border-radius: var(--r-md);
          max-width: 82%; line-height: 1.4;
        }
        .b-gd__msg--in {
          align-self: flex-start;
          background: var(--surface-2); border: 1px solid var(--border);
        }
        .b-gd__msg--out {
          align-self: flex-end;
          background: var(--orange-soft);
          border: 1px solid color-mix(in oklab, var(--orange) 35%, transparent);
          color: var(--text);
        }
        .b-gd__by {
          display: block; margin-top: 4px; color: var(--orange-text);
          font-family: var(--font-mono); font-size: 10px; letter-spacing: 0; text-transform: uppercase;
        }
        .b-gd__typing {
          align-self: flex-start; display: inline-flex; gap: 4px;
          padding: 8px 10px; border-radius: var(--r-md);
          background: var(--surface-2); border: 1px solid var(--border);
        }
        .b-gd__typing span {
          width: 5px; height: 5px; border-radius: var(--r-pill); background: var(--text-mute);
          animation: typ 1.2s ease-in-out infinite;
        }
        .b-gd__typing span:nth-child(2) { animation-delay: .15s; }
        .b-gd__typing span:nth-child(3) { animation-delay: .3s; }
        @keyframes typ {
          0%, 60%, 100% { opacity: .3; transform: translateY(0); }
          30% { opacity: 1; transform: translateY(-2px); }
        }
      `}</style>
    </div>
  );
}

function BMiniExecution() {
  const t = useTranslations("quasarSystem");
  return (
    <div className="b-ex">
      <div className="b-ex__bg" aria-hidden>
        {/* stars */}
        {Array.from({ length: 18 }).map((_, i) => (
          <span key={i} className="b-ex__star" style={{
            top: `${(i * 37) % 100}%`,
            left: `${(i * 53) % 100}%`,
            animationDelay: `${(i * 0.25) % 3}s`,
            opacity: 0.3 + ((i * 7) % 7) / 12,
          }} />
        ))}
      </div>

      {/* Kishi astronaut on the left, working */}
      <div className="b-ex__kishi">
        <Image src="/landing-v2-assets/kishi.png" alt="" width={354} height={460} />
        <span className="b-ex__aura" aria-hidden />
        <span className="b-ex__beam" aria-hidden />
      </div>

      {/* Right side: live tasks */}
      <div className="b-ex__tasks">
        <div className="b-ex__task is-done" style={{ animationDelay: "0ms" }}>
          <span className="b-ex__task-icon"><Icon.Check /></span>
          <span>{t("executionMini.frameworkLocked")}</span>
        </div>
        <div className="b-ex__task is-done" style={{ animationDelay: "180ms" }}>
          <span className="b-ex__task-icon"><Icon.Check /></span>
          <span>{t("executionMini.conflictsPatched", { count: 4 })}</span>
        </div>
        <div className="b-ex__task is-doing" style={{ animationDelay: "360ms" }}>
          <span className="b-ex__task-icon"><span className="b-ex__pulse"/></span>
          <span>{t("executionMini.devWorkflowSetup")}</span>
        </div>
      </div>

      <style>{`
        .b-ex {
          position: relative;
          width: 100%; min-height: 140px;
          border-radius: var(--r-md); overflow: hidden;
          background:
            radial-gradient(80% 60% at 20% 50%, color-mix(in oklab, var(--orange) 14%, transparent), transparent 60%),
            linear-gradient(180deg, var(--bg) 0%, var(--bg-deep) 100%);
          border: 1px solid var(--border-strong);
          margin-bottom: 16px;
          display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center;
          padding: 12px 14px 12px 12px;
          gap: 12px;
          container-type: inline-size;
        }
        @container (max-width: 360px) {
          .b-ex {
            grid-template-columns: 1fr;
            justify-items: center; text-align: center;
            padding: 14px;
          }
          .b-ex__kishi { width: 64px; height: 64px; }
          .b-ex__tasks { width: 100%; }
        }
        @media (max-width: 380px) {
          .b-ex {
            grid-template-columns: 56px minmax(0, 1fr);
            gap: 8px; padding: 10px;
          }
          .b-ex__kishi { width: 56px; height: 56px; }
          .b-ex__task { font-size: 10.5px; padding: 5px 7px; }
        }
        .b-ex__bg { position: absolute; inset: 0; pointer-events: none; }
        .b-ex__star {
          position: absolute;
          width: 2px; height: 2px; border-radius: var(--r-pill); background: #fff;
          animation: bx-twinkle 3.6s ease-in-out infinite;
        }
        @keyframes bx-twinkle {
          0%, 100% { opacity: 0.2; transform: scale(0.8); }
          50%      { opacity: 1;   transform: scale(1.1); }
        }

        .b-ex__kishi {
          position: relative; z-index: 1;
          width: 92px; height: 92px;
          display: grid; place-items: center;
        }
        .b-ex__kishi img {
          position: relative; z-index: 2;
          width: 100%; height: 100%; object-fit: contain;
          filter: drop-shadow(0 6px 12px rgba(0,0,0,0.4));
          animation: bx-float 4s ease-in-out infinite;
        }
        @keyframes bx-float {
          0%, 100% { transform: translateY(0) rotate(-1deg); }
          50%      { transform: translateY(-4px) rotate(1deg); }
        }
        .b-ex__aura {
          position: absolute; inset: -6px;
          border-radius: var(--r-pill);
          background: radial-gradient(closest-side, color-mix(in oklab, var(--orange) 30%, transparent), transparent 70%);
          z-index: 1;
          animation: bx-aura 3s ease-in-out infinite;
        }
        @keyframes bx-aura {
          0%, 100% { transform: scale(1); opacity: 0.6; }
          50%      { transform: scale(1.08); opacity: 0.9; }
        }
        .b-ex__beam {
          position: absolute; right: -6px; top: 38%;
          width: 18px; height: 4px;
          background: linear-gradient(90deg, var(--orange), transparent);
          z-index: 2;
          border-radius: 2px;
          animation: bx-beam 1.6s ease-in-out infinite;
        }
        @keyframes bx-beam {
          0%, 100% { opacity: 0.3; transform: scaleX(0.6); }
          50%      { opacity: 1;   transform: scaleX(1.2); }
        }

        .b-ex__tasks { position: relative; z-index: 1; display: flex; flex-direction: column; gap: 5px; }
        .b-ex__task {
          display: grid; grid-template-columns: 18px 1fr; gap: 8px; align-items: center;
          padding: 6px 9px; border-radius: var(--r-sm);
          background: rgba(255,255,255,0.04);
          border: 1px solid rgba(255,255,255,0.08);
          font-size: 11.5px; color: color-mix(in oklab, var(--text) 88%, transparent);
          opacity: 0; transform: translateX(8px);
          animation: bx-task-in 480ms cubic-bezier(.2,.7,.2,1) forwards;
        }
        @keyframes bx-task-in { to { opacity: 1; transform: none; } }
        .b-ex__task.is-done {
          border-color: color-mix(in oklab, var(--success) 30%, transparent);
        }
        .b-ex__task.is-doing {
          border-color: color-mix(in oklab, var(--orange) 35%, transparent);
          background: color-mix(in oklab, var(--orange) 8%, rgba(255,255,255,0.02));
        }
        .b-ex__task-icon {
          width: 16px; height: 16px; border-radius: var(--r-pill);
          display: grid; place-items: center;
        }
        .b-ex__task.is-done .b-ex__task-icon { background: var(--success); color: color-mix(in oklab, var(--success) 18%, var(--bg)); }
        .b-ex__task.is-doing .b-ex__task-icon { background: color-mix(in oklab, var(--orange) 18%, transparent); }
	        .b-ex__pulse {
	          position: relative;
	          width: 6px; height: 6px; border-radius: var(--r-pill); background: var(--orange);
	        }
	        .b-ex__pulse::after {
	          content: "";
	          position: absolute; inset: -5px;
	          border-radius: inherit;
	          border: 1px solid color-mix(in oklab, var(--orange) 60%, transparent);
	          animation: bx-pulse 1.5s ease-out infinite;
	        }
	        @keyframes bx-pulse {
	          0%   { transform: scale(0.4); opacity: 0.75; }
	          70%  { transform: scale(1.4); opacity: 0; }
	          100% { transform: scale(1.4); opacity: 0; }
	        }
	        /* motion-for-everyone: reduced-motion suppression removed */
	      `}</style>
    </div>
  );
}

function BMiniMonetize() {
  // Proof of the DELIVERABLE (a compliant Tebex store setup), not income. The old
  // "$12,480 MRR +34%" chart was a fabricated revenue claim (zero-income lock) and
  // the #1 screenshot-to-roast line on the page.
  const t = useTranslations("quasarSystem");
  const items = [
    t("monetizeMini.items.perksPriced"),
    t("monetizeMini.items.escrowSet"),
    t("monetizeMini.items.retentionLoopOn"),
    t("monetizeMini.items.compliantSetup"),
  ];
  return (
    <div className="b-mn">
      <div className="b-mn__head">
        <FrameworkChip framework="Tebex" size="sm" />
        <span className="t-mono" style={{ fontSize: 10, color: "var(--text-dim)", marginLeft: "auto" }}>{t("monetizeMini.storeSetup")}</span>
      </div>
      <ul className="b-mn__list">
        {items.map((it) => (
          <li key={it} className="b-mn__item">
            <span className="b-mn__tick" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5"/></svg>
            </span>
            {it}
          </li>
        ))}
      </ul>
      <style>{`
        .b-mn { width: 100%; padding-bottom: 14px; }
        .b-mn__head { display: flex; align-items: center; gap: 8px; }
        .b-mn__list { list-style: none; margin: 12px 0 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
        .b-mn__item { display: flex; align-items: center; gap: 9px; font-size: 13px; color: var(--text-mute); }
        .b-mn__tick {
          display: grid; place-items: center; width: 18px; height: 18px; border-radius: var(--r-pill); flex: none;
          background: color-mix(in oklab, var(--success) 15%, transparent); color: var(--success);
        }
      `}</style>
    </div>
  );
}

function BMiniPerf() {
  const t = useTranslations("quasarSystem");
  const bars = [60, 82, 74, 92, 86, 78, 95, 88, 91, 76];
  return (
    <div className="b-pf">
      <div className="b-pf__head">
        <span className="t-mono" style={{ fontSize: 10, color: "var(--text-dim)" }}>{t("perfMini.serverLoad", { count: 64 })}</span>
        {/* PR-1 2026-07-24: unsupported "+22%" stat removed; green chip demoted
            to neutral (green = savings only per the color-role lock). */}
        <span className="chip" style={{ padding: "2px 7px" }}>{t("perfMini.configImproved")}</span>
      </div>
      <div className="b-pf__bars">
        {bars.map((b, i) => (
          <span key={i} className="b-pf__bar" style={{ height: b + "%", animationDelay: (i * 60) + "ms" }} />
        ))}
      </div>
      <style>{`
        .b-pf { width: 100%; padding-bottom: 14px; }
        .b-pf__head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
        .b-pf__bars {
          display: flex; align-items: flex-end; gap: 5px;
          height: 80px;
        }
        .b-pf__bar {
          flex: 1; min-width: 0;
          background: linear-gradient(180deg, var(--orange) 0%, color-mix(in oklab, var(--orange) 30%, transparent) 100%);
          border-radius: 3px 3px 0 0;
          transform-origin: bottom; transform: scaleY(0);
          animation: bar-in 700ms cubic-bezier(.2,.7,.2,1) forwards;
        }
        @keyframes bar-in { to { transform: scaleY(1); } }
      `}</style>
    </div>
  );
}

