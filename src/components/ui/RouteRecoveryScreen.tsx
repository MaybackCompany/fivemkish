"use client";

import Link from "next/link";
import { FiveMCoachLogo } from "@/components/brand/FiveMCoachLogo";
import styles from "@/app/not-found.module.css";

const destinations = [
  ["01", "Home", "Return to the FiveMCoach homepage.", "/"],
  ["02", "Mistakes", "Avoid the FiveM decisions that make a project harder to ship.", "/mistakes"],
  ["03", "Blog", "Read practical FiveM guidance from the FiveMCoach team.", "/blog"],
  ["04", "Membership", "Compare the support options available to you.", "/#pricing"],
] as const;

function RouteScanner({ error = false }: { error?: boolean }) {
  return (
    <div className={styles.scanner} aria-hidden="true">
      <span className={`${styles.signal} ${styles.signalLeft}`} />
      <span className={`${styles.signal} ${styles.signalRight}`} />
      <svg className={styles.scannerGraphic} viewBox="0 0 520 520" role="presentation">
        <circle className={styles.orbitOuter} cx="252" cy="226" r="178" />
        <circle className={styles.orbitInner} cx="252" cy="226" r="139" />
        <g className={styles.lensGroup}>
          <circle className={styles.lensShadow} cx="252" cy="226" r="113" />
          <circle className={styles.lensFrame} cx="252" cy="226" r="107" />
          <circle className={styles.lensSurface} cx="252" cy="226" r="88" />
          <circle className={styles.lensCore} cx="252" cy="226" r="46" />
          <g className={styles.ticks}>
            <path d="M252 130v24M252 298v24M156 226h24M324 226h24" />
            <path d="m184 158 17 17M303 277l17 17M184 294l17-17M303 175l17-17" />
          </g>
          <path className={styles.scanArc} d="M189 209a66 66 0 0 1 123-17" />
          <path className={styles.scanArcSoft} d="M197 253a66 66 0 0 0 107 8" />
          <text className={styles.questionMark} x="252" y="254" textAnchor="middle">{error ? "!" : "?"}</text>
        </g>
        <path className={styles.handleJoin} d="m326 307 27 29" />
        <path className={styles.handle} d="m349 334 113 128" />
        <circle className={styles.handleCap} cx="465" cy="465" r="11" />
      </svg>
    </div>
  );
}

export function RouteRecoveryScreen({
  kind,
  onRetry,
  secondaryHref = "/",
  secondaryLabel = "Back to home",
  embedded = false,
}: {
  kind: "not-found" | "error";
  onRetry?: () => void;
  secondaryHref?: string;
  secondaryLabel?: string;
  embedded?: boolean;
}) {
  const isError = kind === "error";
  const Root = embedded ? "section" : "main";

  return (
    <Root
      className={`${styles.page} ${embedded ? styles.pageEmbedded : ""}`}
      aria-label={embedded ? "Error recovery" : undefined}
    >
      <div className={styles.grid} aria-hidden="true" />
      <div className={styles.shell}>
        <header className={styles.header}>
          <Link className={styles.brand} href="/" aria-label="FiveMCoach home">
            <span className={styles.brandMark}><FiveMCoachLogo className="h-full" priority variant="mark" /></span>
            <span>FiveMCoach</span>
          </Link>
          <span className={styles.status}>{isError ? "Recovery mode" : "Page not found"}</span>
        </header>

        <section className={styles.hero} aria-labelledby="route-recovery-heading">
          <div className={styles.copy}>
            <p className={styles.eyebrow}>{isError ? "Unexpected interruption" : "Lost route"}</p>
            <h1 id="route-recovery-heading" className={`${styles.heading} ${isError ? styles.errorHeading : ""}`}>
              <span className={styles.dot} aria-hidden="true">·</span>
              <span className={styles.number}>{isError ? "ERR" : "404"}</span>
              <span className={styles.srOnly}>{isError ? "Something went wrong" : "Page not found"}</span>
            </h1>
            <p className={styles.lede}>
              {isError
                ? "This page hit an unexpected error. Try loading it again, or choose a clear way back into FiveMCoach."
                : "The page you were after isn't here. It may have moved, or the link may be outdated. Choose a clear way back into FiveMCoach."}
            </p>
            <div className={styles.actions}>
              {isError && onRetry ? (
                <button type="button" className={styles.primaryAction} onClick={onRetry}>Try again</button>
              ) : (
                <Link className={styles.primaryAction} href="/">Back to home</Link>
              )}
              <Link className={styles.secondaryAction} href={isError ? secondaryHref : "/#pricing"}>
                {isError ? secondaryLabel : "View membership"}
              </Link>
            </div>
          </div>
          <RouteScanner error={isError} />
        </section>

        <nav className={styles.destinations} aria-label="Helpful destinations">
          <h2 className={styles.srOnly}>Choose a new destination</h2>
          {destinations.map(([number, title, description, href]) => (
            <Link className={styles.destination} href={href} key={number}>
              <span className={styles.destinationMeta}>
                <span>{number}</span>
                <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20"><path d="M7 17 17 7M8 7h9v9" /></svg>
              </span>
              <span className={styles.destinationTitle}>{title}</span>
              <span className={styles.destinationDescription}>{description}</span>
            </Link>
          ))}
        </nav>
      </div>
    </Root>
  );
}
