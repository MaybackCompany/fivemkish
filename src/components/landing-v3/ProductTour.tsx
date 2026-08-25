"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import Image from "next/image";
import { Play, ShieldCheck } from "@/components/icons";
import { useTranslations } from "next-intl";
import { ExpandableScreen, ExpandableScreenContent, ExpandableScreenTrigger } from "@/components/ui/expandable-screen";
import { QUASAR_VIDEOS, showcaseThumb } from "@/data/quasar-showcases";
import { trackEvent } from "@/lib/analytics";

const CHAPTER_KEYS = ["stuck", "paths", "support", "membership", "delivery"] as const;

export function ProductTour() {
  const t = useTranslations("landingV3.tour");
  const [activeVideo, setActiveVideo] = useState(0);
  const [showcasePlaying, setShowcasePlaying] = useState(false);
  const thumbRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const showcase = QUASAR_VIDEOS[activeVideo] ?? QUASAR_VIDEOS[0];

  function selectVideo(index: number) {
    setActiveVideo(index);
  }

  function onThumbKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next = index;
    if (event.key === "ArrowRight") next = (index + 1) % QUASAR_VIDEOS.length;
    else if (event.key === "ArrowLeft") next = (index - 1 + QUASAR_VIDEOS.length) % QUASAR_VIDEOS.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = QUASAR_VIDEOS.length - 1;
    else return;
    event.preventDefault();
    selectVideo(next);
    thumbRefs.current[next]?.focus();
  }

  return (
    <section id="tour" className="lv3-section lv3-tour" aria-labelledby="lv3-tour-title">
      <div className="wrap">
        <header className="lv3-section-head">
          <p className="lv3-eyebrow">{t("eyebrow")}</p>
          <h2 id="lv3-tour-title">{t("title")}</h2>
          <p>{t("body")}</p>
        </header>
        <div className="lv3-tour__overview">
          <div className="lv3-video-frame">
            <button type="button" aria-label={t("play")} disabled><Image src="/landing-v2-assets/hero-command-center.webp" alt="" fill sizes="(max-width: 760px) 92vw, 620px" /><span className="lv3-video-shade" /><span className="lv3-video-poster-label">{t("posterLabel")}</span><i><ShieldCheck aria-hidden="true" /></i><strong>{t("playLabel")}</strong></button>
          </div>
          <ol className="lv3-tour__chapters">
            {CHAPTER_KEYS.map((key, index) => <li key={key}><span>{String(index + 1).padStart(2, "0")}</span><div><strong>{t(`chapters.${key}.title`)}</strong><p>{t(`chapters.${key}.body`)}</p></div></li>)}
          </ol>
        </div>
        <div className="lv3-tour__gallery">
          <div className="lv3-tour__gallery-copy"><p className="lv3-eyebrow">{t("galleryEyebrow")}</p><h3>{t("galleryTitle")}</h3><p>{t("galleryBody")}</p></div>
          <div className="lv3-showcase">
            <ExpandableScreen layoutId={`lv3-showcase-${showcase.id}`} contentRadius="0px" onExpandedChange={(expanded) => { setShowcasePlaying(expanded); if (expanded) trackEvent("landing_v3_showcase_start", { videoId: showcase.id }); }}>
              <ExpandableScreenTrigger className="lv3-showcase__stage">
                <button type="button" aria-label={t("playShowcase", { title: showcase.title })}><Image src={showcaseThumb(showcase.id)} alt="" fill unoptimized sizes="(max-width: 760px) 92vw, 580px" /><span className="lv3-video-shade" /><i><Play aria-hidden="true" /></i><strong>{showcase.title}</strong></button>
              </ExpandableScreenTrigger>
              <ExpandableScreenContent className="bg-[#0c0a09]" ariaLabel={t("playShowcase", { title: showcase.title })}>
                {showcasePlaying && <iframe className="size-full" src={`https://www.youtube.com/embed/${showcase.id}?autoplay=1&rel=0&playsinline=1&modestbranding=1`} title={showcase.title} loading="eager" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />}
              </ExpandableScreenContent>
            </ExpandableScreen>
            <div className="lv3-showcase__strip" role="tablist" aria-label={t("galleryAria") }>{QUASAR_VIDEOS.slice(0, 5).map((video, index) => <button key={video.id} ref={(node) => { thumbRefs.current[index] = node; }} type="button" role="tab" aria-selected={activeVideo === index} tabIndex={activeVideo === index ? 0 : -1} onClick={() => selectVideo(index)} onKeyDown={(event) => onThumbKeyDown(event, index)}><Image src={showcaseThumb(video.id, true)} alt="" fill unoptimized sizes="140px" /><span>{video.title}</span></button>)}</div>
          </div>
        </div>
      </div>
    </section>
  );
}
