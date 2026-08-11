"use client";

import type { ReactNode } from "react";
import { X } from "lucide-react";
import type { Tone } from "./cells";

/* Right-side record drawer — the design's customer/lead drawer template.
   Avatar header + status pill · action row · facts grid · timeline · stage bar. */

const TONE: Record<Tone, string> = { default: "", accent: "accent", ok: "ok", warn: "warn", crit: "crit" };

export function CrmDrawer({
  open,
  onClose,
  width = 448,
  children,
}: {
  open: boolean;
  onClose: () => void;
  width?: number;
  children: ReactNode;
}) {
  if (!open) return null;
  return (
    <>
      <button type="button" className="crmx-drawer-scrim" aria-label="Close" onClick={onClose} />
      <aside className="crmx-drawer" style={{ width }} role="dialog" aria-modal="true">
        {children}
      </aside>
    </>
  );
}

export function DrawerHeader({
  avatar,
  initials,
  eyebrow,
  name,
  meta,
  status,
  onClose,
}: {
  avatar?: string | null;
  initials?: string;
  eyebrow?: string;
  name: string;
  meta?: string;
  status?: { label: string; tone: Tone };
  onClose: () => void;
}) {
  return (
    <div className="crmx-drawer-head">
      {avatar ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={avatar} alt="" className="crmx-drawer-av" width={52} height={52} />
      ) : initials ? (
        <span className="crmx-drawer-av" aria-hidden="true">{initials}</span>
      ) : null}
      <div style={{ flex: 1, minWidth: 0 }}>
        {eyebrow ? <div className="crmx-drawer-eyebrow">{eyebrow}</div> : null}
        <div className="crmx-drawer-name">{name}</div>
        {meta ? <div className="crmx-drawer-meta">{meta}</div> : null}
        {status ? (
          <div style={{ marginTop: 9 }}>
            <span className={`crmx-pill ${TONE[status.tone]}`}>
              <span className="dot" />
              {status.label}
            </span>
          </div>
        ) : null}
      </div>
      <button type="button" className="crmx-drawer-x" onClick={onClose} aria-label="Close">
        <X className="h-[15px] w-[15px]" aria-hidden="true" />
      </button>
    </div>
  );
}

export function DrawerActions({ children }: { children: ReactNode }) {
  return <div className="crmx-drawer-actions">{children}</div>;
}

export function DrawerBody({ children }: { children: ReactNode }) {
  return <div className="crmx-drawer-body">{children}</div>;
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <div className="crmx-sectlabel">{children}</div>;
}

export interface Fact {
  label: string;
  value: ReactNode;
  color?: string;
}

export function FactsGrid({ facts }: { facts: Fact[] }) {
  return (
    <div className="crmx-facts">
      {facts.map((f, i) => (
        <div key={i} className="crmx-fact">
          <div className="lbl">{f.label}</div>
          <div className="val" style={f.color ? { color: f.color } : undefined}>
            {f.value}
          </div>
        </div>
      ))}
    </div>
  );
}

export interface TimelineItem {
  text: ReactNode;
  time: string;
  color?: string;
}

export function Timeline({ items }: { items: TimelineItem[] }) {
  return (
    <div>
      {items.map((e, i) => (
        <div key={i} className="crmx-tl-item">
          <span className="dot" style={e.color ? { background: e.color } : undefined} />
          <span>
            <span className="txt">{e.text}</span>
            <span className="tm">{e.time}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

export function StageBar({ count, activeIndex }: { count: number; activeIndex: number }) {
  return (
    <div className="crmx-stagebar">
      {Array.from({ length: count }).map((_, i) => (
        <span key={i} className={i <= activeIndex ? "on" : ""} />
      ))}
    </div>
  );
}

