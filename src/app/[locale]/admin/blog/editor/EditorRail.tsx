"use client";

import { useState } from "react";
import type { QaCheck } from "@/lib/blog-qa";
import type { OutlineHeading } from "./editor-model";
import { CheckRow, ScoreRing, type CheckState, type RingTone } from "./editor-ui";

// Left rail (264px): Outline tab (live headings from bodyMd + real content
// score) and Checks tab (the full runQaChecks gate, replacing the demo's
// fake SEO_QUICK / FUNNEL_CHECKS lists).

export interface ContentScore {
  value: number;
  tone: RingTone;
  words: number;
  minutes: number;
  passed: number;
  total: number;
  blocking: number;
}

interface EditorRailProps {
  outline: OutlineHeading[];
  checks: QaCheck[];
  score: ContentScore;
  onJumpTop: () => void;
  onJumpHeading: (heading: OutlineHeading) => void;
}

type RailTab = "outline" | "checks";

function checkState(check: QaCheck): CheckState {
  if (check.pass) return "pass";
  return check.level === "hard" ? "fail" : "warn";
}

export default function EditorRail({ outline, checks, score, onJumpTop, onJumpHeading }: EditorRailProps) {
  const [tab, setTab] = useState<RailTab>("outline");

  return (
    <aside className="bos-card bos-ed-rail" aria-label="Editor rail">
      <div className="bos-ed-tabs">
        {(
          [
            ["outline", "Outline"],
            ["checks", "Checks"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            data-active={String(tab === value)}
            aria-pressed={tab === value}
            onClick={() => setTab(value)}
          >
            {label}
            {value === "checks" && score.blocking > 0 ? ` (${score.blocking})` : ""}
          </button>
        ))}
      </div>

      <div className="bos-ed-rail-body">
        {tab === "outline" ? (
          <>
            <div className="bos-col" style={{ gap: 2 }}>
              <button
                type="button"
                className="bos-outline-item"
                style={{ fontWeight: 600 }}
                onClick={onJumpTop}
              >
                Title and dek
              </button>
              {outline.map((h) => (
                <button
                  key={`${h.line}-${h.charIndex}`}
                  type="button"
                  className="bos-outline-item"
                  data-level={h.level}
                  onClick={() => onJumpHeading(h)}
                >
                  <span className="bos-outline-lvl">H{h.level}</span>
                  <span className="bos-ellipsis">{h.text}</span>
                </button>
              ))}
              {outline.length === 0 && (
                <p className="bos-tip" style={{ padding: "4px 8px" }}>
                  No headings yet. Start body lines with ## or ### to build the outline.
                </p>
              )}
            </div>

            <div className="bos-insp-title" style={{ marginTop: 18 }}>
              Content score
            </div>
            <div className="bos-row" style={{ gap: 12, alignItems: "center" }}>
              <ScoreRing value={score.value} tone={score.tone} large />
              <div className="bos-tip" style={{ fontSize: 11.5 }}>
                {score.words.toLocaleString("en")} words · ~{score.minutes} min read
                <br />
                QA {score.passed}/{score.total} checks passing
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="bos-row" style={{ gap: 12, marginBottom: 8 }}>
              <ScoreRing value={score.value} tone={score.tone} large />
              <div style={{ fontSize: 12, fontWeight: 600 }}>
                Publish gate
                <br />
                <span
                  style={{
                    fontSize: 11.5,
                    fontWeight: 500,
                    color: score.blocking === 0 ? "var(--bos-ok)" : "var(--bos-bad)",
                  }}
                >
                  {score.blocking === 0
                    ? "Ready: all hard checks pass"
                    : `${score.blocking} hard check${score.blocking === 1 ? "" : "s"} blocking`}
                </span>
              </div>
            </div>
            {checks.map((c) => (
              <CheckRow
                key={c.id}
                state={checkState(c)}
                label={c.label}
                hint={c.pass ? undefined : c.hint}
              />
            ))}
          </>
        )}
      </div>
    </aside>
  );
}

