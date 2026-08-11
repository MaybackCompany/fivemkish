"use client";

import { useCallback, useEffect, useState } from "react";
import { Crown, Clock3, Copy, Check } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { CrmField, CrmInput, CrmSelect, Toggle } from "../_ui/CrmModal";

interface Tier {
  id: string;
  name: string;
  slug: string;
  permissionLevel: number;
}

interface MembershipGrant {
  id: string;
  userId: string;
  userName: string;
  tier: string;
  kind: "comp" | "trial";
  status: string;
  endsAt: string | null;
  since: string;
}

type Mode = "comp" | "trial";
type Billing = "monthly" | "quarterly" | "yearly";

const COMP_DURATIONS = [
  { label: "No expiry", days: 0 },
  { label: "1 month", days: 30 },
  { label: "3 months", days: 90 },
  { label: "1 year", days: 365 },
] as const;

const TRIAL_DURATIONS = [
  { label: "7 days", days: 7 },
  { label: "14 days", days: 14 },
  { label: "30 days", days: 30 },
] as const;

const BILLINGS: { label: string; value: Billing }[] = [
  { label: "Monthly", value: "monthly" },
  { label: "Quarterly", value: "quarterly" },
  { label: "Yearly", value: "yearly" },
];

export function MembershipGrants() {
  const { toast } = useToast();

  const [tiers, setTiers] = useState<Tier[]>([]);
  const [grants, setGrants] = useState<MembershipGrant[]>([]);
  const [loading, setLoading] = useState(true);

  // Form
  const [identifier, setIdentifier] = useState("");
  const [tierId, setTierId] = useState("");
  const [mode, setMode] = useState<Mode>("comp");
  const [durationDays, setDurationDays] = useState<number>(0);
  const [trialDays, setTrialDays] = useState<number>(7);
  const [billing, setBilling] = useState<Billing>("monthly");
  const [emailLink, setEmailLink] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [trialUrl, setTrialUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [confirmRevoke, setConfirmRevoke] = useState<MembershipGrant | null>(null);

  const fetchGrants = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/grant-membership");
      if (res.ok) {
        const data = await res.json();
        setGrants(Array.isArray(data.grants) ? data.grants : []);
      }
    } catch {
      toast("Failed to load memberships", "error");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetch("/api/billing/tiers?all=true")
      .then((r) => r.json())
      .then((data: Tier[]) => {
        if (Array.isArray(data)) {
          // Membership tiers only (drop Archive / free, permissionLevel 0).
          const membership = data.filter((t) => t.permissionLevel > 0);
          setTiers(membership);
          if (membership[0]) setTierId(membership[0].id);
        }
      })
      .catch(() => setError("Failed to load tiers"));
    fetchGrants();
  }, [fetchGrants]);

  async function submit() {
    if (!identifier.trim()) {
      setError("Enter a user email, username, or ID");
      return;
    }
    if (!tierId) {
      setError("Pick a membership tier");
      return;
    }
    setBusy(true);
    setError(null);
    setTrialUrl(null);
    setCopied(false);

    try {
      const res = await fetch("/api/admin/grant-membership", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: identifier.trim(),
          tierId,
          mode,
          durationDays: mode === "comp" ? durationDays : trialDays,
          ...(mode === "trial" ? { billing, sendEmail: emailLink } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Request failed");

      if (data.mode === "comp") {
        toast(`${data.tier} membership granted`);
        setIdentifier("");
      } else {
        setTrialUrl(data.checkoutUrl);
        toast(
          emailLink
            ? `Trial link created and emailed`
            : `Trial link created`,
        );
      }
      fetchGrants();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed");
    } finally {
      setBusy(false);
    }
  }

  async function copyTrialUrl() {
    if (!trialUrl) return;
    try {
      await navigator.clipboard.writeText(trialUrl);
      setCopied(true);
      toast("Trial link copied");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast("Copy failed, select the link manually", "error");
    }
  }

  function revoke(grant: MembershipGrant) {
    setConfirmRevoke(null);
    fetch(`/api/admin/grant-membership?id=${grant.id}`, { method: "DELETE" })
      .then(async (res) => {
        if (!res.ok) {
          toast("Failed to revoke membership", "error");
          return;
        }
        toast("Membership revoked");
        fetchGrants();
      })
      .catch(() => toast("Failed to revoke membership", "error"));
  }

  const durations = mode === "comp" ? COMP_DURATIONS : TRIAL_DURATIONS;
  const durationValue = mode === "comp" ? durationDays : trialDays;
  const setDuration = (days: number) =>
    mode === "comp" ? setDurationDays(days) : setTrialDays(days);

  return (
    <div className="mb-6">
      <div className="flex items-center gap-3 mb-3">
        <div className="rounded-lg p-2" style={{ background: "var(--c-surface-2)", border: "1px solid var(--c-border)" }}>
          <Crown className="h-5 w-5" style={{ color: "var(--c-accent)" }} aria-hidden="true" />
        </div>
        <div>
          <h2 className="crmx-card-title">Membership &amp; trials</h2>
          <p className="crmx-card-sub">
            Comp full Builder, Elite, or Enterprise access, or send a card-required trial that locks in when the customer adds a card.
          </p>
        </div>
      </div>

      <div className="crmx-card pad">
        {/* Mode toggle */}
        <div className="crmx-tabs mb-4" role="tablist" aria-label="Grant type" style={{ width: "fit-content" }}>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "comp"}
            onClick={() => { setMode("comp"); setError(null); setTrialUrl(null); }}
            className={`crmx-tab ${mode === "comp" ? "active" : ""}`}
          >
            <Crown className="h-3.5 w-3.5" aria-hidden="true" />
            Comp full access
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "trial"}
            onClick={() => { setMode("trial"); setError(null); setTrialUrl(null); }}
            className={`crmx-tab ${mode === "trial" ? "active" : ""}`}
          >
            <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
            Card-required trial
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <CrmField label="User (email, username, or ID)" htmlFor="member-user">
            <CrmInput
              id="member-user"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="john@example.com"
            />
          </CrmField>

          <CrmField label="Tier" htmlFor="member-tier">
            <CrmSelect
              id="member-tier"
              value={tierId}
              onChange={(e) => setTierId(e.target.value)}
            >
              {tiers.length === 0 && <option value="">Loading...</option>}
              {tiers.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </CrmSelect>
          </CrmField>

          <CrmField label={mode === "comp" ? "Duration" : "Trial length"} htmlFor="member-duration">
            <CrmSelect
              id="member-duration"
              value={durationValue}
              onChange={(e) => setDuration(Number(e.target.value))}
            >
              {durations.map((d) => (
                <option key={d.days} value={d.days}>{d.label}</option>
              ))}
            </CrmSelect>
          </CrmField>

          {mode === "trial" ? (
            <CrmField label="Bills as" htmlFor="member-billing">
              <CrmSelect
                id="member-billing"
                value={billing}
                onChange={(e) => setBilling(e.target.value as Billing)}
              >
                {BILLINGS.map((b) => (
                  <option key={b.value} value={b.value}>{b.label}</option>
                ))}
              </CrmSelect>
            </CrmField>
          ) : (
            <div className="flex items-end">
              <button type="button" className="cos-btn primary w-full" onClick={submit} disabled={busy}>
                {busy ? "Granting..." : "Grant membership"}
              </button>
            </div>
          )}
        </div>

        {mode === "trial" && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="crmx-checkrow" style={{ borderBottom: 0, padding: 0, flex: "1 1 auto", minWidth: 0 }}>
              <div className="body">
                <div className="t">Email the trial link to the customer</div>
                <div className="s">Send the card-required link straight to their inbox.</div>
              </div>
              <Toggle on={emailLink} onClick={() => setEmailLink(!emailLink)} label="Email the trial link to the customer" />
            </div>
            <button type="button" className="cos-btn primary" onClick={submit} disabled={busy}>
              {busy ? "Creating..." : "Create trial link"}
            </button>
          </div>
        )}

        {error && <p className="crmx-modal-err mt-3" role="alert">{error}</p>}

        {trialUrl && (
          <div className="mt-4 rounded-lg p-3" style={{ background: "var(--c-surface-2)", border: "1px solid var(--c-border)" }}>
            <p className="crmx-field" style={{ marginBottom: 6 }}>
              <span className="lbl">Card-required trial link {emailLink ? "(also emailed to the customer)" : ""}</span>
            </p>
            <div className="flex items-center gap-2">
              <CrmInput
                readOnly
                value={trialUrl}
                className="mono"
                onFocus={(e) => e.target.select()}
              />
              <button type="button" className="cos-btn shrink-0" onClick={copyTrialUrl}>
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span className="ml-1">{copied ? "Copied" : "Copy"}</span>
              </button>
            </div>
            <p className="crmx-card-sub mt-1.5">
              The customer adds a card to start the trial. No charge until it ends, and they can cancel anytime before then.
            </p>
          </div>
        )}
      </div>

      {/* Active memberships + trials */}
      <div className="mt-4">
        <h3 className="cos-kpi-eyebrow mb-2">Active memberships &amp; trials</h3>
        {loading ? (
          <div className="cos-empty">
            <div className="ic"><Clock3 className="h-4 w-4" aria-hidden="true" /></div>
            <p className="text-sm t2">Loading...</p>
          </div>
        ) : grants.length === 0 ? (
          <div className="cos-empty">
            <div className="ic"><Crown className="h-4 w-4" aria-hidden="true" /></div>
            <p className="text-sm t2">No comped memberships or trials yet.</p>
          </div>
        ) : (
          <div className="cos-panel">
            <table className="cos-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Tier</th>
                  <th>Type</th>
                  <th>Ends</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {grants.map((g) => (
                  <tr key={g.id}>
                    <td>
                      <span className="font-medium text-foreground">{g.userName}</span>
                    </td>
                    <td className="t2">{g.tier}</td>
                    <td>
                      {g.kind === "comp" ? (
                        <span className="cos-chip stage-contacted">Comp</span>
                      ) : (
                        <span className="cos-chip stage-qualified">Trial</span>
                      )}
                    </td>
                    <td className="mono t2">
                      {g.endsAt ? new Date(g.endsAt).toLocaleDateString() : "No expiry"}
                    </td>
                    <td className="text-right">
                      {g.kind === "comp" && (
                        <button type="button" className="cos-btn danger xs" onClick={() => setConfirmRevoke(g)}>
                          Revoke
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={!!confirmRevoke}
        title="Revoke membership"
        message={
          confirmRevoke
            ? `Revoke ${confirmRevoke.tier} access from ${confirmRevoke.userName}? Their permission level recomputes from any remaining paid subscriptions.`
            : ""
        }
        confirmLabel="Revoke"
        variant="danger"
        onConfirm={() => confirmRevoke && revoke(confirmRevoke)}
        onCancel={() => setConfirmRevoke(null)}
      />
    </div>
  );
}

