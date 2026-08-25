"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useInView } from "motion/react";
import { trackEvent } from "@/lib/analytics";
import {
  databaseProofStories,
  proofInitials,
  type ProofStory,
} from "./testimonial-proof";

export function ProofAuthority() {
  const t = useTranslations("landingV3.proof");
  const decisionRef = useRef<HTMLSpanElement>(null);
  const decisionInView = useInView(decisionRef, { once: true, amount: 0.75 });
  const [databaseStories, setDatabaseStories] = useState<ProofStory[]>([]);
  const [databaseState, setDatabaseState] = useState<"loading" | "ready" | "unavailable">("loading");
  const stories = databaseStories;

  useEffect(() => {
    const controller = new AbortController();

    async function loadApprovedTestimonials() {
      try {
        const response = await fetch("/api/testimonials", {
          headers: { Accept: "application/json" },
          signal: controller.signal,
        });
        if (!response.ok) {
          setDatabaseState("unavailable");
          return;
        }
        const payload: unknown = await response.json();
        setDatabaseStories(databaseProofStories(payload));
        setDatabaseState("ready");
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setDatabaseState("unavailable");
      }
    }

    void loadApprovedTestimonials();
    return () => controller.abort();
  }, []);

  return (
    <section
      id="proof"
      className="lv3-section lv3-proof"
      aria-labelledby="lv3-proof-title"
      data-database-testimonials={databaseState}
    >
      <div className="wrap">
        <header className="lv3-section-head">
          <p className="lv3-eyebrow">{t("eyebrow")}</p>
          <h2 id="lv3-proof-title">{t("title")}</h2>
          <p>{t("body")}</p>
        </header>
        <div className="lv3-proof__stories">
          {stories.length === 0 ? (
            <article data-proof-state="withheld" className="is-featured">
              <span>Evidence policy</span>
              <p>No static customer quote is published until exact wording, source provenance, and display consent are retained.</p>
            </article>
          ) : stories.map((story, index) => (
            <article key={story.sourceId ?? `${story.name}-${story.quote}`} className={index === 0 ? "is-featured" : undefined}>
              <span>{t(`categories.${index % 3}`)}</span>
              <blockquote>&ldquo;{story.quote}&rdquo;</blockquote>
              <footer>
                <span className="lv3-proof__avatar-fallback" aria-hidden="true">
                  {proofInitials(story.name)}
                </span>
                <div><strong>{story.name}</strong><small>{story.role}</small></div>
              </footer>
            </article>
          ))}
        </div>
        <div className="lv3-commitment lv3-proof__commitment">
          <p>
            <span
              ref={decisionRef}
              className="lv3-hero__highlight lv3-section-highlight"
              data-rin={decisionInView ? "" : undefined}
            >
              {t("decision")}
            </span>
          </p>
          <a className="lv3-button lv3-button--primary lv3-magic-button" href="#pricing" onClick={() => trackEvent("landing_v3_proof_cta_click", { target: "pricing", copy_variant: "commitment_v1", commitment_moment: "proof" })}>{t("cta")}</a>
        </div>
      </div>
    </section>
  );
}
