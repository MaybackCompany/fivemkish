"use client";

import { Code2, ServerCog, CheckCircle2 } from "@/components/icons";
import { useTranslations } from "next-intl";
import { trackEvent } from "@/lib/analytics";
import { selectPathGoal } from "@/lib/hero-path";

type LearningPath = "owner" | "developer";

const PATHS: { key: LearningPath; goal: "server_owner" | "developer"; icon: typeof ServerCog }[] = [
  { key: "owner", goal: "server_owner", icon: ServerCog },
  { key: "developer", goal: "developer", icon: Code2 },
];

export function PlanFinder() {
  const t = useTranslations("offerLanding.paths");

  return (
    <section id="get-plan" style={{ contentVisibility: "auto", containIntrinsicSize: "0 640px" }}>
      <div className="wrap">
        <div className="section-head reveal">
          <span className="t-eyebrow"><span className="dot" /> {t("eyebrow")}</span>
          <h2 className="t-h1" style={{ marginTop: 10 }}>{t("title")}</h2>
          <p>{t("body")}</p>
        </div>

        <div className="pf-paths reveal">
          {PATHS.map(({ key, goal, icon: Icon }) => (
            <article key={key} className="pf-path">
              <div className="pf-path__icon" aria-hidden="true"><Icon size={22} /></div>
              <span className="pf-path__label">{t(`${key}.label`)}</span>
              <h3>{t(`${key}.title`)}</h3>
              <p>{t(`${key}.body`)}</p>
              <ul>
                {Array.from({ length: 4 }, (_, index) => (
                  <li key={index}>
                    <CheckCircle2 size={15} aria-hidden="true" />
                    <span>{t(`${key}.outcomes.${index}`)}</span>
                  </li>
                ))}
              </ul>
              <a
                href="#pricing"
                onClick={() => {
                  selectPathGoal(goal);
                  trackEvent("learning_path_selected", { path: goal });
                }}
              >
                {t(`${key}.cta`)}
              </a>
            </article>
          ))}
        </div>

        <p className="pf-bridge reveal">
          <strong>{t("bridge.title")}</strong> {t("bridge.body")}
        </p>
      </div>

      <style>{`
        .pf-paths { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; max-width: 960px; margin: 34px auto 0; }
        .pf-path { display: flex; flex-direction: column; align-items: flex-start; padding: 28px; border: 1px solid var(--border); border-radius: var(--r-xl); background: color-mix(in oklab, var(--surface) 86%, transparent); box-shadow: var(--shadow-card); }
        .pf-path__icon { display: grid; place-items: center; width: 44px; height: 44px; border-radius: var(--r-md); background: var(--accent-ghost); color: var(--accent); border: 1px solid var(--accent-line); }
        .pf-path__label { margin-top: 18px; font-family: var(--font-mono); font-size: 10.5px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--accent); }
        .pf-path h3 { margin: 8px 0 0; font-family: var(--font-display); font-size: clamp(22px, 2.5vw, 28px); letter-spacing: -.02em; }
        .pf-path > p { margin: 10px 0 0; color: var(--text-mute); font-size: 14px; line-height: 1.6; }
        .pf-path ul { display: flex; flex-direction: column; gap: 9px; margin: 20px 0 0; padding: 0; list-style: none; }
        .pf-path li { display: flex; gap: 9px; align-items: flex-start; color: var(--text-mute); font-size: 13.5px; line-height: 1.45; }
        .pf-path li svg { flex: none; margin-top: 2px; color: var(--success); }
        .pf-path a { display: inline-flex; justify-content: center; width: 100%; margin-top: auto; padding: 12px 18px; border: 1px solid var(--border-strong); border-radius: var(--r-pill); color: var(--text); font-weight: 700; text-decoration: none; transition: transform var(--dur-tap) ease, border-color var(--dur-tap) ease, background-color var(--dur-tap) ease; }
        .pf-path a:hover { transform: translateY(-1px); border-color: var(--accent); background: var(--accent-ghost); }
        .pf-path a:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
        .pf-bridge { max-width: 760px; margin: 22px auto 0; text-align: center; color: var(--text-mute); font-size: 13px; line-height: 1.6; }
        .pf-bridge strong { color: var(--text); }
        @media (max-width: 760px) { .pf-paths { grid-template-columns: 1fr; } .pf-path { padding: 22px; } }
      `}</style>
    </section>
  );
}

export default PlanFinder;
