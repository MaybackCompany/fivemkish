"use client";
/* ===== Who you work with — stacked bento =====
   A — the TEAM: real faces + role (the human payoff of "you need a team").
   B — the WORK, on film: a click-to-load player + thumbnail strip of real Quasar
       Store showcases, so the track record is shown rather than claimed.
   The single overview video still lives in VslSection. Single blue accent
   (60-30-10). */
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Crown, Store, Database, Bot, type LucideIcon } from "lucide-react";
import { trackEvent } from "@/lib/analytics";
import { QUASAR_VIDEOS, showcaseThumb as thumb } from "@/data/quasar-showcases";
import { OPERATORS as OPERATOR_DATA, type OperatorRecord } from "@/data/operators";
import { SectionIntro } from "./SectionIntro";

/* PR3: the tools marquee that used to live here was the page's third logo strip
   (the hero framework row and the VslSection tools marquee already carry that
   signal), so the tile, its TOOLS data and its ToolLogo renderer were removed.
   VslSection keeps the one marquee. */

/* Real operators — data shared with /about via src/data/operators.ts (the
   canonical attribution source). Each carries a specialty icon so the row
   scans as four distinct experts, not four avatars. */
type Operator = OperatorRecord & { icon: LucideIcon };
const OPERATOR_ICONS: Record<string, LucideIcon> = { kishi: Crown, quasar: Store, red: Database, cruze: Bot };
const OPERATORS: Operator[] = OPERATOR_DATA.map((o) => ({ ...o, icon: OPERATOR_ICONS[o.id] ?? Crown }));

/* Real Quasar Store showcases — data shared with the Done4U QuasarShowcase
   section via src/data/quasar-showcases.ts. Embeds only load on click. */
const AUTO_MS = 4500;

export function TeamPartner() {
  const t = useTranslations("teamPartner");
  const [openId, setOpenId] = useState<string | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const stripRef = useRef<HTMLDivElement>(null);
  const active = QUASAR_VIDEOS[activeIdx] ?? QUASAR_VIDEOS[0];

  // Auto-advance through the showcases (for ALL users — product decision).
  // Pauses only while a video is playing or the gallery is hovered.
  useEffect(() => {
    if (playing || paused) return;
    const t = window.setInterval(() => setActiveIdx((i) => (i + 1) % QUASAR_VIDEOS.length), AUTO_MS);
    return () => window.clearInterval(t);
  }, [playing, paused]);

  // Center the active thumbnail by scrolling ONLY the strip's own horizontal
  // overflow. scrollIntoView() was yanking the whole PAGE down to this section
  // every time the carousel auto-advanced; scrolling strip.scrollLeft is
  // contained and never moves the page.
  useEffect(() => {
    const strip = stripRef.current;
    const el = strip?.querySelector<HTMLElement>(`[data-idx="${activeIdx}"]`);
    if (!strip || !el) return;
    strip.scrollTo({
      left: el.offsetLeft - strip.clientWidth / 2 + el.clientWidth / 2,
      behavior: "smooth",
    });
  }, [activeIdx]);

  return (
    <section id="team" style={{ contentVisibility: "auto", containIntrinsicSize: "0 860px" }}>
      <div className="wrap">
        <SectionIntro
          eyebrow={t("eyebrow")}
          title={t("heading")}
          description={t("subheading")}
        />

        <div className="tp-stack reveal">
          {/* A — the team (real faces). PR3: the tile no longer repeats the
              section heading; the eyebrow plus the one-line hint is enough. */}
          <article className="tp-tile tp-tile--ops">
            <div className="tp-ops__head">
              <span className="tp-tile__eyebrow">{t("operators.eyebrow")}</span>
              <p className="tp-tile__sub">
                {t("operators.sub")}
              </p>
            </div>
            <div className="tp-ops">
              {OPERATORS.map((o) => {
                const open = openId === o.id;
                const RoleIcon = o.icon;
                return (
                  <button
                    type="button"
                    key={o.id}
                    className={`tp-op${open ? " is-open" : ""}`}
                    aria-expanded={open}
                    onClick={() => setOpenId(open ? null : o.id)}
                  >
                    <Image className="tp-op__av" src={o.img} alt={o.name} width={56} height={56} />
                    <span className="tp-op__name">{o.name}</span>
                    <span className="tp-op__role"><RoleIcon className="tp-op__role-ico" aria-hidden="true" />{t(`operators.${o.id}.role`)}</span>
                    <span className="tp-op__more">
                      <span className="tp-op__more-in">
                        <span className="tp-op__title">{t(`operators.${o.id}.title`)}</span>
                        <span className="tp-op__creds">{t(`operators.${o.id}.creds`)}</span>
                      </span>
                    </span>
                    <span className="tp-op__hint" aria-hidden="true">{open ? t("operators.hintLess") : t("operators.hintMore")}</span>
                  </button>
                );
              })}
            </div>
          </article>

          {/* B — the marketplace, on film */}
          <article className="tp-tile tp-tile--media">
            <div className="tp-tile__copy">
              <span className="tp-tile__eyebrow">{t("media.eyebrow")}</span>
              <h3 className="tp-tile__title">{t("media.title")}</h3>
              <p className="tp-tile__sub">
                {t("media.sub")}
              </p>
              <a
                className="tp-media__link"
                href="https://www.youtube.com/@quasarstore"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackEvent("team_quasar_channel_click", {})}
              >
                {t("media.watchLink")}
              </a>
            </div>

            <div
              className="qv"
              onMouseEnter={() => setPaused(true)}
              onMouseLeave={() => setPaused(false)}
            >
              <div className="qv__stage">
                {playing ? (
                  <iframe
                    className="qv__frame"
                    src={`https://www.youtube.com/embed/${active.id}?autoplay=1&rel=0&playsinline=1&modestbranding=1`}
                    title={t("media.frameTitle", { title: active.title })}
                    loading="lazy"
                    allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; web-share"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allowFullScreen
                  />
                ) : (
                  <button
                    type="button"
                    className="qv__poster"
                    aria-label={t("media.playAria", { title: active.title })}
                    onClick={() => {
                      setPlaying(true);
                      trackEvent("team_quasar_video_play", { videoId: active.id, title: active.title });
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={thumb(active.id)} alt="" loading="lazy" decoding="async" />
                    <span className="qv__shade" />
                    <span className="qv__play"><PlayGlyph /></span>
                    <span className="qv__badge">{active.title}</span>
                  </button>
                )}
                {/* Hedge: if YouTube walls the inline embed (bot/login check),
                    this always opens the real video on YouTube. */}
                <a
                  className="qv__ext"
                  href={`https://www.youtube.com/watch?v=${active.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={t("media.openYoutube")}
                  onClick={() => trackEvent("team_quasar_video_external", { videoId: active.id })}
                >
                  {t("media.youtubeLink")}
                </a>
              </div>

              <div className="qv__strip" role="tablist" aria-label={t("media.stripAriaLabel")} ref={stripRef}>
                {QUASAR_VIDEOS.map((v, i) => (
                  <button
                    key={v.id}
                    type="button"
                    role="tab"
                    data-idx={i}
                    aria-selected={i === activeIdx}
                    className={`qv__thumb${i === activeIdx ? " is-active" : ""}`}
                    title={v.title}
                    onClick={() => {
                      setActiveIdx(i);
                      setPlaying(false);
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={thumb(v.id, true)} alt="" loading="lazy" decoding="async" />
                    <span className="qv__thumb__name">{v.title}</span>
                  </button>
                ))}
              </div>
            </div>
          </article>

        </div>

        <div className="tp-cta-row reveal">
          <a
            href="#get-plan"
            className="tp-cta"
            onClick={() => trackEvent("team_partner_cta_click", { target: "get-plan" })}
          >
            {t("cta")}
          </a>
        </div>
      </div>

      <style>{`
        /* PR3: was a one-off 56px, half of every other section. Inherits the
           page rhythm now (clamp(72px, 8vh, 112px) in landing-v2.css). */
        .tp-stack { display: flex; flex-direction: column; gap: 12px; margin-top: 28px; }
        .tp-tile {
          position: relative; display: flex; flex-direction: column; gap: 10px;
          border: 1px solid var(--border); border-radius: var(--r-xl);
          background: color-mix(in oklab, var(--surface) 84%, transparent);
          padding: 16px 18px; overflow: hidden;
        }
        .tp-tile__eyebrow { font-family: var(--font-mono); font-size: 10.5px; text-transform: uppercase; color: var(--text-dim); }
        .tp-tile__title { margin: 0; font-family: var(--font-display); font-weight: 700; font-size: 24px; line-height: 1.1; letter-spacing: -0.02em; color: var(--text); }
        .tp-tile__title--sm { font-size: 19px; }
        .tp-tile__sub { margin: 0; font-size: 13.5px; line-height: 1.55; color: var(--text-mute); }

        /* A — operators: header on top, compact card row below. Each card is a
           toggle: tap reveals the full title + credentials (accordion grow). */
        .tp-tile--ops { flex-direction: column; gap: 16px; }
        .tp-ops__head { display: flex; flex-direction: column; gap: 6px; max-width: 640px; }
        .tp-ops { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; align-items: start; }
        .tp-op {
          position: relative; display: flex; flex-direction: column; align-items: center; gap: 5px; text-align: center;
          padding: 12px 10px; border-radius: var(--r-lg); cursor: pointer; width: 100%;
          border: 1px solid var(--border); background: color-mix(in oklab, var(--surface-2) 42%, transparent);
          font: inherit; color: inherit;
          transition: border-color var(--dur-ui) ease, transform var(--dur-ui) cubic-bezier(.2,.7,.2,1);
        }
        .tp-op:hover { border-color: color-mix(in oklab, var(--accent) 32%, var(--border)); transform: translateY(-2px); }
        .tp-op.is-open { border-color: color-mix(in oklab, var(--accent) 45%, var(--border)); }
        .tp-op:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
        .tp-op__av {
          width: 48px; height: 48px; border-radius: var(--r-pill); object-fit: cover; margin-bottom: 2px;
          box-shadow: 0 0 0 2px color-mix(in oklab, var(--accent) 55%, transparent), 0 8px 18px -10px rgba(0,0,0,0.55);
          transition: box-shadow var(--dur-ui) ease;
        }
        .tp-op:hover .tp-op__av, .tp-op.is-open .tp-op__av { box-shadow: 0 0 0 3px var(--accent), 0 12px 24px -8px color-mix(in oklab, var(--accent) 60%, transparent); }
        .tp-op__name { font-family: var(--font-display); font-weight: 700; font-size: 15px; color: var(--text); letter-spacing: -0.01em; }
        .tp-op__role { display: inline-flex; align-items: center; gap: 5px; font-family: var(--font-mono); font-size: 11px; color: var(--text-mute); }
        .tp-op__role-ico { width: 12px; height: 12px; stroke-width: 2; color: color-mix(in oklab, var(--accent) 62%, #fff); flex: none; }
        /* Reveal: grid-rows 0fr -> 1fr animates to content height with no fixed value. */
        .tp-op__more { display: grid; grid-template-rows: 0fr; width: 100%; transition: grid-template-rows var(--dur-reveal) cubic-bezier(.2,.7,.2,1); }
        .tp-op.is-open .tp-op__more { grid-template-rows: 1fr; }
        .tp-op__more-in { min-height: 0; overflow: hidden; display: flex; flex-direction: column; gap: 4px; opacity: 0; transition: opacity var(--dur-ui) ease; }
        .tp-op.is-open .tp-op__more-in { opacity: 1; padding-top: 8px; }
        .tp-op__title { font-size: 12px; font-weight: 600; color: var(--text); line-height: 1.3; text-wrap: balance; }
        .tp-op__creds { font-family: var(--font-mono); font-size: 10.5px; color: var(--text-mute); line-height: 1.45; text-wrap: balance; }
        .tp-op__hint { margin-top: 4px; font-family: var(--font-mono); font-size: 9.5px; letter-spacing: 0.04em; color: var(--accent); opacity: 0.85; }

        /* B — marketplace on film */
        .tp-tile--media { flex-direction: row; align-items: center; gap: 28px; }
        .tp-tile--media .tp-tile__copy { flex: 1 1 auto; display: flex; flex-direction: column; gap: 10px; justify-content: center; }
        /* Lighter than --accent: accent-as-TEXT on the dark bg needs the bright
           tone for AA, while accent-as-BUTTON-bg uses the darker --accent. */
        .tp-media__link { margin-top: 4px; font-size: 12.5px; font-weight: 600; color: color-mix(in oklab, var(--accent) 55%, #fff); text-decoration: underline; text-underline-offset: 2px; }
        .tp-media__link:hover { text-decoration: underline; }
        .qv { flex: 0 0 clamp(280px, 40%, 440px); min-width: 0; display: flex; flex-direction: column; gap: 10px; }
        .qv__ext {
          position: absolute; right: 10px; top: 10px; z-index: 2;
          padding: 3px 9px; border-radius: var(--r-pill); font-size: 10.5px; font-weight: 700;
          color: #fff; text-decoration: none;
          background: color-mix(in oklab, #000 60%, transparent);
          border: 1px solid color-mix(in oklab, #fff 18%, transparent);
          transition: background-color var(--dur-tap) ease, color var(--dur-tap) ease;
        }
        .qv__ext:hover { background: var(--accent); color: var(--accent-ink); }
        .qv__stage { position: relative; aspect-ratio: 16 / 9; border-radius: var(--r-lg); overflow: hidden; border: 1px solid var(--border); background: #000; }
        .qv__frame { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }
        .qv__poster { position: absolute; inset: 0; width: 100%; height: 100%; padding: 0; border: 0; cursor: pointer; background: none; }
        .qv__poster img { width: 100%; height: 100%; object-fit: cover; display: block; }
        .qv__shade { position: absolute; inset: 0; background: radial-gradient(120% 90% at 50% 45%, transparent 40%, rgba(0,0,0,0.55)); }
        .qv__play {
          position: absolute; left: 50%; top: 50%; transform: translate(-50%,-50%);
          width: 56px; height: 56px; border-radius: var(--r-pill); display: grid; place-items: center;
          background: var(--accent); color: var(--accent-ink);
          box-shadow: var(--shadow-glow);
          transition: transform var(--dur-tap) ease;
        }
        .qv__poster:hover .qv__play { transform: translate(-50%,-50%) scale(1.07); }
        .qv__play svg { width: 20px; height: 20px; margin-left: 2px; fill: currentColor; }
        .qv__badge {
          position: absolute; left: 12px; bottom: 12px; padding: 4px 10px; border-radius: var(--r-pill);
          font-size: 11px; font-weight: 700; color: var(--text);
          background: color-mix(in oklab, #000 55%, transparent); border: 1px solid color-mix(in oklab, #fff 14%, transparent);
        }
        .qv__strip { display: flex; gap: 8px; overflow-x: auto; scroll-snap-type: x mandatory; padding-bottom: 2px; scrollbar-width: thin; }
        .qv__thumb {
          position: relative; flex: 0 0 104px; aspect-ratio: 16 / 9; border-radius: var(--r-sm); overflow: hidden;
          border: 1px solid var(--border); cursor: pointer; padding: 0; background: none; scroll-snap-align: start;
          opacity: 0.55; transition: opacity var(--dur-tap) ease, border-color var(--dur-tap) ease;
        }
        .qv__thumb:hover { opacity: 0.85; }
        .qv__thumb.is-active { opacity: 1; border-color: var(--accent); }
        .qv__thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
        .qv__thumb__name {
          position: absolute; left: 0; right: 0; bottom: 0; padding: 3px 6px;
          font-size: 8.5px; font-weight: 700; color: #fff; text-align: left;
          background: linear-gradient(transparent, rgba(0,0,0,0.78)); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }

        .tp-cta-row { display: flex; justify-content: center; margin-top: 24px; }
        .tp-cta {
          display: inline-flex; align-items: center; padding: 12px 24px; border-radius: var(--r-pill);
          background: var(--accent); color: var(--accent-ink); text-decoration: none;
          font-family: var(--font-display); font-weight: 700; font-size: 14.5px;
          transition: transform var(--dur-tap) ease, background-color var(--dur-tap) ease;
        }
        .tp-cta:hover { transform: translateY(-1px); background: var(--accent-hover); }
        .tp-cta:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }

        @media (max-width: 880px) {
          .tp-tile--ops, .tp-tile--media { flex-direction: column; align-items: stretch; }
          .tp-tile--ops .tp-tile__copy, .tp-tile--media .tp-tile__copy { flex: none; }
          .tp-ops { grid-template-columns: repeat(2, 1fr) !important; }
          .qv { flex: none; width: 100%; }
        }
        /* Reduced-motion suppression intentionally omitted (animate for all). */
      `}</style>
    </section>
  );
}

function PlayGlyph() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}

export default TeamPartner;

