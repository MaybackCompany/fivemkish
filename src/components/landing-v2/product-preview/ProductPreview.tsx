import Image from "next/image";
import { BookOpen, CheckCircle2 } from "@/components/icons";
import type { HTMLAttributes, ReactNode } from "react";
import styles from "./ProductPreview.module.css";

function classNames(...values: Array<string | undefined>) {
  return values.filter(Boolean).join(" ");
}

export interface FiveMCoachProductShellProps
  extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
}

export function FiveMCoachProductShell({
  children,
  className,
  ...props
}: FiveMCoachProductShellProps) {
  return (
    <div className={classNames(styles.shell, className)} {...props}>
      {children}
    </div>
  );
}

export interface PreviewHeaderProps extends HTMLAttributes<HTMLDivElement> {
  brand: ReactNode;
  context?: ReactNode;
  logoSrc?: string;
  logoAlt?: string;
  children?: ReactNode;
}

export function PreviewHeader({
  brand,
  context,
  logoSrc = "/logos/logoazul.webp",
  logoAlt = "",
  children,
  className,
  ...props
}: PreviewHeaderProps) {
  return (
    <div className={classNames(styles.header, className)} {...props}>
      <span className={styles.identity}>
        <span className={styles.brandMark}>
          <Image src={logoSrc} alt={logoAlt} width={28} height={28} />
        </span>
        <strong>{brand}</strong>
      </span>

      {children ??
        (context != null ? <span className={styles.context}>{context}</span> : null)}
    </div>
  );
}

export interface PreviewPanelProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
}

export function PreviewPanel({
  children,
  className,
  ...props
}: PreviewPanelProps) {
  return (
    <div className={classNames(styles.panel, className)} {...props}>
      {children}
    </div>
  );
}

export interface PreviewBrowserProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  title?: ReactNode;
  meta?: ReactNode;
  children: ReactNode;
}

export function PreviewBrowser({
  title,
  meta,
  children,
  className,
  ...props
}: PreviewBrowserProps) {
  return (
    <div className={classNames(styles.browser, className)} {...props}>
      <div className={styles.browserBar}>
        <span className={styles.browserDots} aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        {title != null ? <strong>{title}</strong> : <span />}
        {meta != null ? <small>{meta}</small> : <span />}
      </div>
      <div className={styles.browserBody}>{children}</div>
    </div>
  );
}

export interface PreviewPhoneProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
}

export function PreviewPhone({
  children,
  className,
  ...props
}: PreviewPhoneProps) {
  return (
    <div className={classNames(styles.phone, className)} {...props}>
      <span className={styles.phoneSpeaker} aria-hidden="true" />
      <div className={styles.phoneBody}>{children}</div>
      <span className={styles.phoneHome} aria-hidden="true" />
    </div>
  );
}

export interface PreviewFooterProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "resource"> {
  resourceLabel: ReactNode;
  resource: ReactNode;
  outcomeLabel: ReactNode;
  outcome: ReactNode;
}

export function PreviewFooter({
  resourceLabel,
  resource,
  outcomeLabel,
  outcome,
  className,
  ...props
}: PreviewFooterProps) {
  return (
    <div className={classNames(styles.footer, className)} {...props}>
      <span>
        <BookOpen aria-hidden="true" />
        <small>{resourceLabel}</small>
        <strong>{resource}</strong>
      </span>
      <span>
        <CheckCircle2 aria-hidden="true" />
        <small>{outcomeLabel}</small>
        <strong>{outcome}</strong>
      </span>
    </div>
  );
}

export interface PreviewRowProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  icon?: ReactNode;
  title?: ReactNode;
  meta?: ReactNode;
  trailing?: ReactNode;
  children?: ReactNode;
}

export function PreviewRow({
  icon,
  title,
  meta,
  trailing,
  children,
  className,
  ...props
}: PreviewRowProps) {
  return (
    <div className={classNames(styles.row, className)} {...props}>
      {icon != null ? <span className={styles.rowIcon}>{icon}</span> : null}
      <span className={styles.rowCopy}>
        {title != null ? <strong>{title}</strong> : null}
        {meta != null ? <small>{meta}</small> : null}
        {children}
      </span>
      {trailing != null ? <span className={styles.rowTrailing}>{trailing}</span> : null}
    </div>
  );
}

export type PreviewStatusTone =
  | "neutral"
  | "accent"
  | "success"
  | "warning"
  | "danger";

export interface PreviewStatusProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: PreviewStatusTone;
  children: ReactNode;
}

export function PreviewStatus({
  tone = "neutral",
  children,
  className,
  ...props
}: PreviewStatusProps) {
  return (
    <span
      className={classNames(styles.status, styles[`status_${tone}`], className)}
      {...props}
    >
      {children}
    </span>
  );
}

export interface PreviewProgressProps extends HTMLAttributes<HTMLDivElement> {
  value: number;
  max?: number;
  label: string;
}

export function PreviewProgress({
  value,
  max = 100,
  label,
  className,
  ...props
}: PreviewProgressProps) {
  const safeMax = max > 0 ? max : 100;
  const safeValue = Math.min(Math.max(value, 0), safeMax);
  const scale = safeValue / safeMax;

  return (
    <div
      className={classNames(styles.progress, className)}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuenow={safeValue}
      {...props}
    >
      <span style={{ transform: `scaleX(${scale})` }} />
    </div>
  );
}
