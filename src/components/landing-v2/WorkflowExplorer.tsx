"use client";

import Image from "next/image";
import {
  BookOpen,
  Check,
  CheckCircle2,
  Code2,
  Compass,
  LifeBuoy,
  Play,
  Rocket,
  ServerCog,
  ShoppingBag,
  type LucideIcon,
} from "@/components/icons";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { OPERATORS } from "@/data/operators";
import { trackEvent } from "@/lib/analytics";
import { SectionIntro } from "./SectionIntro";
import styles from "./WorkflowExplorer.module.css";

type AudienceKey = "owner" | "developer";
type StageKey = "plan" | "configure" | "troubleshoot" | "launch" | "learn" | "build" | "debug" | "monetize";

interface Audience {
  key: AudienceKey;
}

const AUDIENCES: readonly Audience[] = [
  { key: "owner" },
  { key: "developer" },
];

const STAGES: Record<AudienceKey, readonly StageKey[]> = {
  owner: ["plan", "configure", "troubleshoot", "launch"],
  developer: ["learn", "build", "debug", "monetize"],
};

const STAGE_ICONS: readonly LucideIcon[] = [Compass, Code2, LifeBuoy, Rocket];
const TEAM = OPERATORS.filter(({ id }) => ["kishi", "red", "cruze"].includes(id));

function nextTabIndex(key: string, index: number, length: number) {
  if (key === "ArrowRight" || key === "ArrowDown") return (index + 1) % length;
  if (key === "ArrowLeft" || key === "ArrowUp") return (index - 1 + length) % length;
  if (key === "Home") return 0;
  if (key === "End") return length - 1;
  return null;
}

function CoachStack({ primary = "kishi" }: { primary?: string }) {
  const ordered = [...TEAM].sort((a, b) => Number(b.id === primary) - Number(a.id === primary));
  return (
    <span className={styles.coachStack} aria-hidden="true">
      {ordered.map((person) => (
        <Image key={person.id} src={person.img} alt="" width={36} height={36} />
      ))}
    </span>
  );
}

function CoachNote({ person = "kishi", children }: { person?: string; children: ReactNode }) {
  const operator = OPERATORS.find(({ id }) => id === person) ?? OPERATORS[0];
  return (
    <div className={styles.coachNote}>
      <Image src={operator.img} alt="" width={42} height={42} />
      <span><strong>{operator.name}</strong><small>{children}</small></span>
      <CheckCircle2 aria-hidden="true" />
    </div>
  );
}

interface SceneProps {
  audience: AudienceKey;
  stage: StageKey;
  title: string;
  resource: string;
  outcome: string;
}

function DirectionScene({ audience, resource }: Pick<SceneProps, "audience" | "resource">) {
  const t = useTranslations("workflowExplorer");
  const owner = audience === "owner";
  return (
    <div className={styles.directionScene}>
      <div className={styles.destinationImage}>
        {owner ? (
          <Image src="/images/city-hero.webp" alt="" fill sizes="(max-width: 960px) 100vw, 60vw" />
        ) : (
          <div className={styles.tebexDestination}>
            <Code2 aria-hidden="true" />
            <div className={styles.offerPreview}>
              <span><i /><i /><i /></span>
              <strong>{t("productPreview.integrationLibrary")}</strong>
              <small>{t("productPreview.frameworkGuides")}</small>
              <small>{t("productPreview.versioning")}</small>
            </div>
          </div>
        )}
        <span className={styles.destinationShade} />
        <span className={styles.destinationLabel}>
          {owner ? <ServerCog aria-hidden="true" /> : <ShoppingBag aria-hidden="true" />}
          {t(`audiences.${audience}`)}
        </span>
      </div>
      <div className={styles.roadmapCard}>
        <span className={styles.cardEyebrow}>{t("productPreview.roadmap")}</span>
        <strong>{resource}</strong>
        <div className={styles.milestones}>
          {[0, 1, 2].map((item) => <i key={item} className={item === 0 ? styles.milestoneActive : ""} />)}
        </div>
        <CoachNote>{t("productPreview.contextReady")}</CoachNote>
      </div>
    </div>
  );
}

function BuildScene({ audience, resource }: Pick<SceneProps, "audience" | "resource">) {
  const t = useTranslations("workflowExplorer");
  const owner = audience === "owner";
  return (
    <div className={styles.buildScene}>
      <article className={styles.lessonCard}>
        <div className={styles.lessonMedia}>
          <Image
            src={owner ? "/images/blog/fivem-coach-features.webp" : "/images/outcomes/lua-resource-path.svg"}
            alt=""
            fill
            sizes="(max-width: 960px) 100vw, 38vw"
          />
          <span className={styles.play}><Play aria-hidden="true" /></span>
        </div>
        <span><small>{t("productPreview.classroom")}</small><strong>{resource}</strong></span>
      </article>
      <article className={styles.buildChecklist}>
        <span className={styles.cardEyebrow}>{t("productPreview.roadmapProgress")}</span>
        {[t("productPreview.lessonPreview"), t("productPreview.guidePreview"), t("productPreview.savedLesson")].map((item, index) => (
          <span key={item} className={index < 2 ? styles.isComplete : ""}>
            <i>{index < 2 ? <Check aria-hidden="true" /> : index + 1}</i>{item}
          </span>
        ))}
        <CoachNote person="cruze">{t("productPreview.recommendedLesson")}</CoachNote>
      </article>
    </div>
  );
}

function SupportScene({ audience, resource }: Pick<SceneProps, "audience" | "resource">) {
  const t = useTranslations("workflowExplorer");
  const owner = audience === "owner";
  return (
    <div className={styles.supportScene}>
      <div className={styles.ticketWindow}>
        <div className={styles.windowBar}>
          <span><i /><i /><i /></span>
          <strong>{t("productPreview.supportTicket")}</strong>
          <small>{t("productPreview.contextReady")}</small>
        </div>
        <div className={styles.ticketBody}>
          <div className={styles.ticketSummary}>
            <LifeBuoy aria-hidden="true" />
            <span><small>{t("productPreview.filesAttached")}</small><strong>{owner ? "server-console.log" : "fxmanifest.lua"}</strong></span>
          </div>
          <pre><code>{owner ? "[ERROR] dependency oxmysql was not ready" : "SCRIPT ERROR: attempt to call a nil value"}</code></pre>
          <div className={styles.reply}>
            <Image src="/landing-v2-assets/operators/red.webp" alt="" width={44} height={44} />
            <span><small>{t("productPreview.expertReply")}</small><strong>RED</strong><p>{owner ? t("productPreview.troubleshootReply") : t("productPreview.debugReply")}</p></span>
          </div>
          <div className={styles.linkedGuide}>
            <BookOpen aria-hidden="true" />
            <span><small>{t("productPreview.linkedResource")}</small><strong>{resource}</strong></span>
            <CheckCircle2 aria-hidden="true" />
          </div>
        </div>
      </div>
      <div className={styles.supportCircle}>
        <CoachStack primary="red" />
        <span><small>{t("tour.community")}</small><strong>{t("preview.helpValue")}</strong></span>
      </div>
    </div>
  );
}

function LaunchScene({ audience, outcome }: Pick<SceneProps, "audience" | "outcome">) {
  const t = useTranslations("workflowExplorer");
  const owner = audience === "owner";
  return (
    <div className={styles.launchScene}>
      <Image
        src={owner ? "/images/city-live-mockup.webp" : "/images/outcomes/tebex-launch-system.svg"}
        alt=""
        fill
        sizes="(max-width: 960px) 100vw, 60vw"
      />
      <span className={styles.launchShade} />
      <div className={styles.launchStatus}>
        <span className={styles.launchIcon}>{owner ? <ServerCog aria-hidden="true" /> : <ShoppingBag aria-hidden="true" />}</span>
        <span><small>{t("productPreview.launchChecklist")}</small><strong>{outcome}</strong></span>
        <div className={styles.launchChecks}>
          {[t("productPreview.documentation"), t("productPreview.supportPolicy"), t("productPreview.ready")].map((item) => (
            <span key={item}><Check aria-hidden="true" />{item}</span>
          ))}
        </div>
        <CoachNote>{t("productPreview.complete")}</CoachNote>
      </div>
    </div>
  );
}

function JourneyScene(props: SceneProps) {
  const stagePosition = STAGES[props.audience].indexOf(props.stage);
  if (stagePosition === 0) return <DirectionScene audience={props.audience} resource={props.resource} />;
  if (stagePosition === 1) return <BuildScene audience={props.audience} resource={props.resource} />;
  if (stagePosition === 2) return <SupportScene audience={props.audience} resource={props.resource} />;
  return <LaunchScene audience={props.audience} outcome={props.outcome} />;
}

interface WorkflowExplorerProps {
  sectionId?: string;
  compact?: boolean;
  intro?: {
    eyebrow: string;
    title: string;
    body: string;
  };
}

export function WorkflowExplorer({
  sectionId = "workflows",
  compact = false,
  intro,
}: WorkflowExplorerProps = {}) {
  const t = useTranslations("workflowExplorer");
  const teamT = useTranslations("teamPartner.operators");
  const [audience, setAudience] = useState<AudienceKey>("owner");
  const [stageIndex, setStageIndex] = useState(0);
  const audienceRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const stageRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const previousRef = useRef<HTMLButtonElement | null>(null);
  const nextRef = useRef<HTMLButtonElement | HTMLAnchorElement | null>(null);
  const pendingFocus = useRef<"previous" | "next" | null>(null);

  const stages = STAGES[audience];
  const activeStage = stages[stageIndex] ?? stages[0];
  const messageKey = `stages.${audience}.${activeStage}`;
  const isFirst = stageIndex === 0;
  const isLast = stageIndex === stages.length - 1;

  useEffect(() => {
    const direction = pendingFocus.current;
    if (!direction) return;
    pendingFocus.current = null;
    const frame = requestAnimationFrame(() => {
      (direction === "previous" && !isFirst ? previousRef.current : nextRef.current)?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [isFirst, stageIndex]);

  function selectAudience(nextAudience: AudienceKey) {
    if (nextAudience === audience) return;
    setAudience(nextAudience);
    setStageIndex(0);
    trackEvent("workflow_audience_selected", { audience: nextAudience });
  }

  function selectStage(index: number, source = "stage_tab") {
    if (index === stageIndex) return;
    setStageIndex(index);
    trackEvent("workflow_stage_selected", { audience, stage: stages[index], source });
  }

  function handleAudienceKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const next = nextTabIndex(event.key, index, AUDIENCES.length);
    if (next === null) return;
    event.preventDefault();
    selectAudience(AUDIENCES[next].key);
    audienceRefs.current[next]?.focus();
  }

  function handleStageKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const next = nextTabIndex(event.key, index, stages.length);
    if (next === null) return;
    event.preventDefault();
    selectStage(next, "keyboard");
    stageRefs.current[next]?.focus();
  }

  function move(direction: "previous" | "next") {
    const next = direction === "previous" ? stageIndex - 1 : stageIndex + 1;
    if (next < 0 || next >= stages.length) return;
    pendingFocus.current = direction;
    selectStage(next, direction);
  }

  const progressStyle = { "--journey-progress": `${stageIndex / (stages.length - 1)}` } as CSSProperties;

  return (
    <section
      id={sectionId}
      className={`${styles.section}${compact ? ` ${styles.compact}` : ""}`}
      aria-labelledby="workflow-explorer-title"
    >
      <div className="wrap">
        <SectionIntro
          id="workflow-explorer-title"
          eyebrow={intro?.eyebrow ?? t("eyebrow")}
          title={intro?.title ?? t("title")}
          description={intro?.body ?? t("body")}
          maxWidth="820px"
        />

        <div className={`${styles.shell} reveal`}>
          <div className={styles.audiences} role="tablist" aria-label={t("audienceAria")}>
            {AUDIENCES.map(({ key }, index) => (
              <button
                key={key}
                ref={(node) => { audienceRefs.current[index] = node; }}
                id={`workflow-audience-tab-${key}`}
                className={styles.audience}
                type="button"
                role="tab"
                aria-selected={audience === key}
                aria-controls="workflow-audience-panel"
                tabIndex={audience === key ? 0 : -1}
                onClick={() => selectAudience(key)}
                onKeyDown={(event) => handleAudienceKeyDown(event, index)}
              >
                <span className={styles.audienceVisual}>
                  <Image
                    src={key === "owner" ? "/landing-v3/audiences/server-owner-cat.webp" : "/landing-v3/audiences/developer-cat.webp"}
                    alt=""
                    width={46}
                    height={46}
                    className={key === "owner" ? styles.ownerMascot : styles.developerMascot}
                  />
                </span>
                <strong>{t(`audiences.${key}`)}</strong>
              </button>
            ))}
          </div>

          <div id="workflow-audience-panel" role="tabpanel" aria-labelledby={`workflow-audience-tab-${audience}`}>
            <div className={styles.progress} style={progressStyle}>
              <span className={styles.progressTrack} aria-hidden="true"><i /></span>
              <div className={styles.stages} role="tablist" aria-label={t("stageAria")}>
                {stages.map((stage, index) => {
                  const Icon = STAGE_ICONS[index];
                  const selected = index === stageIndex;
                  return (
                    <button
                      key={stage}
                      ref={(node) => { stageRefs.current[index] = node; }}
                      id={`workflow-stage-tab-${audience}-${stage}`}
                      className={styles.stage}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      aria-controls="workflow-stage-panel"
                      tabIndex={selected ? 0 : -1}
                      onClick={() => selectStage(index)}
                      onKeyDown={(event) => handleStageKeyDown(event, index)}
                    >
                      <span><Icon aria-hidden="true" /></span>
                      <small>{String(index + 1).padStart(2, "0")}</small>
                      <strong>{t(`stages.${audience}.${stage}.label`)}</strong>
                    </button>
                  );
                })}
              </div>
            </div>

            <article
              id="workflow-stage-panel"
              className={styles.panel}
              role="tabpanel"
              aria-labelledby={`workflow-stage-tab-${audience}-${activeStage}`}
            >
              <div className={styles.copy}>
                <span className={styles.context}>{String(stageIndex + 1).padStart(2, "0")} · {t(`stages.${audience}.${activeStage}.label`)}</span>
                <h3>{t(`${messageKey}.title`)}</h3>
                <p>{t(`${messageKey}.body`)}</p>

                <div className={styles.proofPoints}>
                  <span><BookOpen aria-hidden="true" /><strong>{t(`${messageKey}.resource`)}</strong></span>
                  <span><CheckCircle2 aria-hidden="true" /><strong>{t(`${messageKey}.outcome`)}</strong></span>
                </div>

                <div className={styles.humanLayer}>
                  <CoachStack primary={stageIndex === 2 ? "red" : "kishi"} />
                  <span><small>{t("tour.expert")}</small><strong>{TEAM.map(({ id, name }) => `${name} · ${teamT(`${id}.role`)}`).join("  /  ")}</strong></span>
                </div>

                <div className={styles.controls}>
                  <button ref={previousRef} type="button" disabled={isFirst} onClick={() => move("previous")}>
                    {t("tour.previous")}
                  </button>
                  {isLast ? (
                    <a
                      ref={(node) => { nextRef.current = node; }}
                      href="#pricing"
                      onClick={() => trackEvent("workflow_pricing_cta_click", { audience, stage: activeStage })}
                    >
                      {t("cta")}
                    </a>
                  ) : (
                    <button ref={(node) => { nextRef.current = node; }} type="button" onClick={() => move("next")}>
                      {t("tour.next")}
                    </button>
                  )}
                </div>
              </div>

              <div key={`${audience}-${activeStage}`} className={styles.visual} aria-hidden="true">
                <div className={styles.visualBrand}>
                  <span><Image src="/logos/logoazul.webp" alt="" width={30} height={30} /><strong>{t("productPreview.brandName")}</strong></span>
                  <small>{t(`audiences.${audience}`)} · {String(stageIndex + 1).padStart(2, "0")}/{stages.length}</small>
                </div>
                <JourneyScene
                  audience={audience}
                  stage={activeStage}
                  title={t(`${messageKey}.title`)}
                  resource={t(`${messageKey}.resource`)}
                  outcome={t(`${messageKey}.outcome`)}
                />
              </div>

              <div className={styles.outcomeBar}>
                <CheckCircle2 aria-hidden="true" />
                <small>{t("preview.outcome")}</small>
                <strong>{t(`${messageKey}.outcome`)}</strong>
              </div>
            </article>

            <p className={styles.liveRegion} aria-live="polite" aria-atomic="true">
              {t("tour.step", { current: stageIndex + 1, total: stages.length })}. {t(`${messageKey}.title`)}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
