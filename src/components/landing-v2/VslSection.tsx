"use client";
/* ===== VSL / Overview section =====
   Split layout: a COMPACT click-to-load video on the left, a scannable
   "what's inside" value list on the right (the 5 beats of the full walkthrough)
   so the section reads in one glance without pressing play. The current asset
   is a trailer; the chaptered VSL drops into the same player later.

   Below the split: a "build on the tools you already use" marquee (favicon +
   name pills) modelled on the store's dc-marquee — frameworks, hosting, AI,
   anticheat. Favicons come from Google's favicon service (already CSP-allowed).

   Command-center motif, orange accent, shared motion tokens. */
import { useState, type ComponentType, type ReactNode } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Play, Users, Handshake, Package, Clock, DoorOpen, type LucideProps } from "lucide-react";
import PlugConnectedIcon from "@/components/ui/plug-connected-icon";
import { trackEvent } from "@/lib/analytics";
import { EMBED_SRC, VIDEO_ID, VIDEO_TITLE } from "./HeroVideoPreview";
import { SectionIntro } from "./SectionIntro";

const POSTER_SRC = "/images/city-hero.webp";

type Chapter = { n: string; key: string; Icon: ComponentType<LucideProps> };

const CHAPTERS: readonly Chapter[] = [
  { n: "01", key: "who", Icon: Users },
  { n: "02", key: "what", Icon: Handshake },
  { n: "03", key: "get", Icon: Package },
  { n: "04", key: "fast", Icon: Clock },
  { n: "05", key: "join", Icon: DoorOpen },
] as const;

/* Brand marks for the marquee. Precedence per tool: node (an inline React icon)
   → light/dark local pair (theme-swapped via .vsl-ic--light/--dark in
   landing-v2.css) → single local img → Google favicon. The framework marks use
   the SAME local assets as the hero so they match. */
type Tool = {
  name: string;
  domain?: string;
  img?: string;
  light?: string;
  dark?: string;
  invert?: boolean;   // white mark: invert to black on light theme
  node?: ReactNode;
};

const TOOLS: Tool[] = [
  { name: "ox", img: "/logos/tools/ox.webp" },
  { name: "ESX", light: "/logos/brands/esx-black.webp", dark: "/logos/brands/esx-white.webp" },
  { name: "QBCore", img: "/logos/brands/qbcore-mark.webp", invert: true },
  { name: "Qbox", img: "/logos/brands/qbox-logo.webp" },
  { name: "ZAP-Hosting", img: "/logos/tools/zap.webp" },
  { name: "OVHcloud", img: "/logos/tools/ovhcloud.webp" },
  { name: "GitHub", img: "/logos/tools/github.webp" },
  { name: "Quasar Store", img: "/logos/quasar-store-mini2.webp" },
  { name: "FiveGuard", img: "/logos/tools/fiveguard.webp" },
  { name: "Claude", img: "/logos/tools/claude.webp" },
  { name: "ChatGPT", img: "/logos/tools/chatgpt.webp" },
];

/* Renders the right mark for a tool: lobehub node, theme-swapped local pair,
   or single self-hosted asset. All marks local — no gstatic favicon requests. */
function ToolMark({ tool }: { tool: Tool }) {
  if (tool.node) return <span className="vsl-ic">{tool.node}</span>;
  if (tool.light && tool.dark) {
    return (
      <>
        {/* eslint-disable @next/next/no-img-element */}
        <img className="vsl-ic vsl-ic--light" src={tool.light} alt="" width={20} height={20} loading="lazy" decoding="async" />
        <img className="vsl-ic vsl-ic--dark" src={tool.dark} alt="" width={20} height={20} loading="lazy" decoding="async" />
        {/* eslint-enable @next/next/no-img-element */}
      </>
    );
  }
  const src = tool.img!;
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={"vsl-ic" + (tool.invert ? " vsl-ic--inv" : "")} src={src} alt="" width={20} height={20} loading="lazy" decoding="async" />;
}

export function VslSection() {
  const t = useTranslations("vsl");
  const [playing, setPlaying] = useState(false);

  function play() {
    setPlaying(true);
    trackEvent("vsl_section_open", { videoId: VIDEO_ID, source: "vsl_section" });
  }

  return (
    <section id="overview" className="vsl reveal" aria-labelledby="vsl-title" style={{ contentVisibility: "auto", containIntrinsicSize: "0 620px" }}>
      <SectionIntro
        id="vsl-title"
        eyebrow={t("eyebrow")}
        title={t.rich("title", { hl: (chunks) => <span className="vsl__hl">{chunks}</span> })}
        description={t("sub")}
      />

      <div className="vsl__split">
        {/* video */}
        <div className="vsl__stage reveal reveal--scale">
          <div className={"vsl__frame" + (playing ? " is-playing" : "")}>
            {playing ? (
              <iframe className="vsl__media" src={EMBED_SRC} title={VIDEO_TITLE} loading="eager" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
            ) : (
              <>
                <Image src={POSTER_SRC} alt={t("poster.alt")} fill sizes="(max-width: 880px) calc(100vw - 40px), 520px" className="vsl__poster" />
                <span className="vsl__shade" aria-hidden />
                <button type="button" className="vsl__play focus-visible:ring-2" aria-label={t("play", { title: VIDEO_TITLE })} onClick={play}>
                  <span className="vsl__play-ring" aria-hidden />
                  <span className="vsl__play-core" aria-hidden><Play /></span>
                </button>
                <span className="vsl__badge" aria-hidden>{t("badge")}</span>
              </>
            )}
          </div>
        </div>

        {/* scannable value list */}
        <ol className="vsl__list reveal" aria-label={t("list.ariaLabel")}>
          {CHAPTERS.map((c) => (
            <li key={c.n} className="vsl__row">
              <span className="vsl__row-mark" aria-hidden>
                <span className="vsl__row-n">{c.n}</span>
                <c.Icon className="vsl__row-ic" strokeWidth={2} aria-hidden />
              </span>
              <span className="vsl__row-text">
                <strong>{t(`chapters.${c.key}.label`)}</strong>
                <span>{t(`chapters.${c.key}.desc`)}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>

      {/* tools marquee */}
      <div className="vsl__tools reveal" aria-label={t("tools.lead")}>
        <span className="vsl__tools-lead">
          <PlugConnectedIcon className="vsl__tools-plug" size={15} color="var(--orange)" strokeWidth={2.25} />
          {t("tools.lead")}
        </span>
        <div className="vsl__marq-mask">
          <div className="vsl__marq">
            {[0, 1].map((rep) =>
              TOOLS.map((tool) => (
                <span key={`${rep}-${tool.name}`} className="vsl__chip" aria-hidden={rep === 1 ? true : undefined}>
                  <ToolMark tool={tool} />
                  {tool.name}
                </span>
              )),
            )}
          </div>
        </div>
      </div>

      <style jsx>{`
        /* PR3: vertical padding matches the page rhythm (the section used to sit
           directly under the proof strip with an 80/32 asymmetry; it now sits
           between two full sections and needs symmetric breathing room). */
        .vsl { position: relative; max-width: 1120px; margin: 0 auto; padding: clamp(72px, 8vh, 112px) 20px; scroll-margin-top: 104px; }
        .vsl__hl { color: var(--orange); background: linear-gradient(180deg, transparent 62%, color-mix(in oklab, var(--orange) 22%, transparent) 62%); }

        .vsl__split { display: grid; grid-template-columns: 1.05fr 0.95fr; gap: 36px; align-items: center; }
        .vsl__stage { width: 100%; }
        .vsl__frame { position: relative; width: 100%; aspect-ratio: 16 / 9; border-radius: var(--r-lg); overflow: hidden; border: 1px solid color-mix(in oklab, var(--border) 90%, transparent); background: var(--surface); box-shadow: 0 32px 70px -40px color-mix(in oklab, var(--orange) 34%, transparent), 0 20px 50px -28px rgba(0,0,0,0.7), inset 0 1px 0 0 color-mix(in oklab, #fff 6%, transparent); transition: box-shadow var(--dur-ui, var(--dur-ui)) var(--ease-out, ease); }
        .vsl__frame:hover { box-shadow: 0 40px 90px -38px color-mix(in oklab, var(--orange) 50%, transparent), 0 22px 56px -26px rgba(0,0,0,0.75), inset 0 1px 0 0 color-mix(in oklab, #fff 8%, transparent); }
        .vsl__media, .vsl__poster { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; border: 0; }
        .vsl__shade { position: absolute; inset: 0; background: radial-gradient(120% 90% at 50% 40%, transparent 42%, rgba(0,0,0,0.4) 100%), linear-gradient(180deg, rgba(0,0,0,0.1), rgba(0,0,0,0.45)); }
        .vsl__play { position: absolute; left: 50%; top: 50%; transform: translate(-50%,-50%); width: 70px; height: 70px; border-radius: var(--r-pill); display: grid; place-items: center; background: transparent; cursor: pointer; }
        .vsl__play-ring { position: absolute; inset: 0; border-radius: var(--r-pill); border: 2px solid color-mix(in oklab, var(--orange) 60%, transparent); animation: vslRing 2.8s var(--ease-out, ease) infinite; }
        @keyframes vslRing { 0% { transform: scale(1); opacity: 0.8; } 100% { transform: scale(1.5); opacity: 0; } }
        .vsl__play-core { position: relative; width: 54px; height: 54px; border-radius: var(--r-pill); display: grid; place-items: center; color: var(--orange-fg, #0b0b0b); background: var(--orange); box-shadow: var(--shadow-glow); transition: transform var(--dur-tap, var(--dur-tap)) var(--ease-out, ease); }
        .vsl__play :global(svg) { width: 22px; height: 22px; margin-left: 3px; fill: currentColor; }
        .vsl__play:hover .vsl__play-core { transform: scale(1.06); }
        .vsl__badge { position: absolute; left: 14px; bottom: 14px; padding: 5px 11px; border-radius: var(--r-pill); font-size: 11.5px; font-weight: 700; color: var(--text); background: color-mix(in oklab, #000 55%, transparent); border: 1px solid color-mix(in oklab, #fff 14%, transparent); backdrop-filter: blur(8px); }

        .vsl__list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
        .vsl__row { display: flex; gap: 14px; padding: 12px 12px; border-radius: var(--r-md); transition: background-color var(--dur-tap, var(--dur-tap)) var(--ease-out, ease); }
        .vsl__row:hover { background: color-mix(in oklab, var(--surface-2) 50%, transparent); }
        .vsl__row-mark { flex: none; display: flex; flex-direction: column; align-items: center; gap: 5px; padding-top: 2px; width: 22px; }
        .vsl__row-n { font-size: 12px; font-weight: 800; letter-spacing: 0.04em; color: var(--orange); line-height: 1; }
        .vsl__row :global(.vsl__row-ic) { width: 14px; height: 14px; color: var(--text-mute); opacity: 0.55; transition: color var(--dur-tap, var(--dur-tap)) var(--ease-out, ease), opacity var(--dur-tap, var(--dur-tap)) var(--ease-out, ease); }
        .vsl__row:hover :global(.vsl__row-ic) { color: var(--orange); opacity: 0.9; }
        .vsl__row-text strong { display: block; font-size: 15px; font-weight: 700; color: var(--text); }
        .vsl__row-text span { display: block; margin-top: 2px; font-size: 13px; line-height: 1.5; color: var(--text-mute); }

        .vsl__tools { margin-top: 44px; }
        .vsl__tools-lead { display: inline-flex; align-items: center; justify-content: center; gap: 8px; width: 100%; text-align: center; font-size: 11px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--text-dim, var(--text-mute)); margin-bottom: 16px; }
        .vsl__tools-lead :global(.vsl__tools-plug) { flex: none; display: block; }
        .vsl__marq-mask { overflow: hidden; -webkit-mask: linear-gradient(90deg, transparent, #000 80px, #000 calc(100% - 80px), transparent); mask: linear-gradient(90deg, transparent, #000 80px, #000 calc(100% - 80px), transparent); }
        .vsl__marq { display: flex; width: max-content; gap: 10px; animation: vslMarq 38s linear infinite; }
        .vsl__marq:hover { animation-play-state: paused; }
        @keyframes vslMarq { from { transform: translateX(0); } to { transform: translateX(-50%); } }
        .vsl__chip { display: inline-flex; align-items: center; gap: 9px; padding: 9px 16px; border-radius: var(--r-pill); white-space: nowrap; font-size: 13.5px; font-weight: 600; color: var(--text); border: 1px solid color-mix(in oklab, var(--border) 80%, transparent); background: color-mix(in oklab, var(--surface-2) 50%, transparent); }
        .vsl__chip :global(img) { width: 20px; height: 20px; border-radius: var(--r-xs); object-fit: contain; }

        @media (max-width: 880px) {
          .vsl__split { grid-template-columns: 1fr; gap: 26px; }
          .vsl__stage { max-width: 560px; margin: 0 auto; width: 100%; }
        }
        /* motion-for-everyone: reduced-motion suppression removed */
      `}</style>
    </section>
  );
}

