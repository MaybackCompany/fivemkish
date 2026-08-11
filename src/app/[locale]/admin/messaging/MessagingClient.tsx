"use client";

import { useCallback, useEffect, useState } from "react";
import { Send } from "lucide-react";
import { PageHeader } from "../_ui/ui";
import { CrmField, CrmInput, CrmSelect, CrmTextarea } from "../_ui/CrmModal";

// Segment messaging: pick a member segment, write the email, test-send to
// yourself, then send. The API dedupes per campaign key, so re-sending a
// campaign only reaches members who haven't received it yet.

interface Segment {
  tier: "any" | "pro" | "elite";
  status: "all_members" | "active_subs" | "trial" | "lifetime";
  path: "any" | "server_owner" | "developer";
}

interface MessagingClientProps {
  adminEmail: string;
}

export function MessagingClient({ adminEmail }: MessagingClientProps) {
  const [segment, setSegment] = useState<Segment>({
    tier: "any",
    status: "all_members",
    path: "any",
  });
  const [count, setCount] = useState<number | null>(null);
  const [subject, setSubject] = useState("");
  const [bodyHtml, setBodyHtml] = useState("");
  const [campaignKey, setCampaignKey] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [testSent, setTestSent] = useState(false);

  const refreshCount = useCallback(async (seg: Segment) => {
    setCount(null);
    const res = await fetch("/api/admin/message-segment", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ segment: seg, mode: "count" }),
    }).catch(() => null);
    if (res?.ok) {
      const data = await res.json();
      setCount(data.count);
    }
  }, []);

  useEffect(() => {
    void refreshCount(segment);
  }, [segment, refreshCount]);

  const run = async (mode: "test" | "send") => {
    setBusy(mode);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/message-segment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          segment,
          mode,
          subject,
          bodyHtml,
          campaignKey,
          testEmail: adminEmail,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Request failed.");
        return;
      }
      if (mode === "test") {
        setTestSent(true);
        setNotice(`Test sent to ${adminEmail}. Check it, then send.`);
      } else {
        setNotice(
          `Sent to ${data.sent} member(s)${data.skipped ? `, ${data.skipped} already received this campaign` : ""}.`,
        );
      }
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <PageHeader
        icon={<Send className="h-5 w-5" aria-hidden="true" />}
        title="Broadcast composer"
        sub="Email a member segment. Opt-outs are excluded automatically and each campaign key sends at most once per member."
      />

      {(error || notice) && (
        <div
          className="crmx-card"
          style={{ padding: "12px 16px", marginTop: 16, display: "flex", alignItems: "center", gap: 10 }}
          role="status"
        >
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: 999,
              flex: "none",
              background: error ? "var(--c-crit)" : "var(--c-ok)",
            }}
          />
          <span style={{ fontSize: 13, color: error ? "var(--c-crit)" : "var(--c-text)" }}>
            {error ?? notice}
          </span>
        </div>
      )}

      <div className="crmx-dash-split">
        {/* ── Left: segment + live recipient count ── */}
        <div className="crmx-card">
          <div className="crmx-card-head">
            <div>
              <div className="crmx-card-title">Segment</div>
              <div className="crmx-card-sub">Who receives this broadcast</div>
            </div>
          </div>
          <div style={{ padding: "16px 20px", display: "flex", flexDirection: "column", gap: 16 }}>
            <CrmField label="Access" htmlFor="seg-access">
              <CrmSelect
                id="seg-access"
                value={segment.status}
                onChange={(e) =>
                  setSegment((s) => ({ ...s, status: e.target.value as Segment["status"] }))
                }
              >
                <option value="all_members">All members</option>
                <option value="active_subs">Active subscribers</option>
                <option value="trial">On trial</option>
                <option value="lifetime">Lifetime</option>
              </CrmSelect>
            </CrmField>
            <CrmField label="Tier" htmlFor="seg-tier">
              <CrmSelect
                id="seg-tier"
                value={segment.tier}
                onChange={(e) =>
                  setSegment((s) => ({ ...s, tier: e.target.value as Segment["tier"] }))
                }
              >
                <option value="any">Any tier</option>
                <option value="pro">Builder</option>
                <option value="elite">Elite</option>
              </CrmSelect>
            </CrmField>
            <CrmField label="Path" htmlFor="seg-path">
              <CrmSelect
                id="seg-path"
                value={segment.path}
                onChange={(e) =>
                  setSegment((s) => ({ ...s, path: e.target.value as Segment["path"] }))
                }
              >
                <option value="any">Any path</option>
                <option value="server_owner">Server owners</option>
                <option value="developer">Developers</option>
              </CrmSelect>
            </CrmField>

            <div className="crmx-kpi">
              <div className="crmx-kpi-top">
                <span className="crmx-kpi-label">Recipients</span>
              </div>
              <div className="crmx-kpi-val">
                {count === null ? "…" : count}
              </div>
              <div className="crmx-kpi-foot">
                <span className="crmx-kpi-sub">
                  {count === null ? "Counting…" : "Live count for this segment"}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ── Right: compose form (subject / body / campaign key / test / send) ── */}
        <div className="crmx-card">
          <div className="crmx-card-head">
            <div>
              <div className="crmx-card-title">Message</div>
              <div className="crmx-card-sub">Test to yourself, then send</div>
            </div>
          </div>
          <div style={{ padding: "16px 20px", display: "flex", flexDirection: "column", gap: 14 }}>
            <CrmField label="Campaign key" htmlFor="msg-key" hint="Dedup id — each key sends at most once per member, e.g. june-launch-announce">
              <CrmInput
                id="msg-key"
                value={campaignKey}
                placeholder="june-launch-announce"
                onChange={(e) => setCampaignKey(e.target.value)}
              />
            </CrmField>
            <CrmField label="Subject" htmlFor="msg-subject">
              <CrmInput
                id="msg-subject"
                value={subject}
                maxLength={120}
                onChange={(e) => setSubject(e.target.value)}
              />
            </CrmField>
            <CrmField label="Body" htmlFor="msg-body" hint="HTML allowed · {name} = first name">
              <CrmTextarea
                id="msg-body"
                rows={10}
                value={bodyHtml}
                placeholder={"<p>Hey {name},</p>\n<p>...</p>"}
                onChange={(e) => setBodyHtml(e.target.value)}
              />
            </CrmField>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={busy !== null || !subject || !bodyHtml}
                onClick={() => run("test")}
                className="cos-btn"
              >
                {busy === "test" ? "Sending..." : `Send test to ${adminEmail || "me"}`}
              </button>
              <button
                type="button"
                disabled={busy !== null || !testSent || !campaignKey}
                onClick={() => {
                  if (
                    window.confirm(
                      `Send "${subject}" to ${count ?? "?"} member(s)? This cannot be unsent.`,
                    )
                  ) {
                    void run("send");
                  }
                }}
                className="cos-btn primary"
              >
                {busy === "send" ? "Sending..." : "Send to segment"}
              </button>
              {!testSent && (
                <span className="t2 text-xs">
                  Test-send first; the real send unlocks after.
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

