"use client";

import { useCallback, useEffect, useState } from "react";
import { Ticket } from "lucide-react";
import { PageHeader } from "../_ui/ui";
import { CrmList, type CrmRow } from "../_ui/CrmList";
import { CrmModal, CrmField, CrmInput, Toggle } from "../_ui/CrmModal";

// Admin coupons + site banner. Coupons live in Stripe (created/deactivated
// here through /api/admin/coupons); the banner is the single SiteBanner row
// that the marketing layout shows to visitors while enabled and unexpired.

interface CouponRow {
  id: string;
  code: string;
  active: boolean;
  percentOff: number | null;
  amountOff: number | null;
  currency: string | null;
  duration: string | null;
  timesRedeemed: number;
  maxRedemptions: number | null;
  expiresAt: string | null;
}

interface BannerState {
  enabled: boolean;
  message: string;
  code: string;
  href: string;
  expiresAt: string | null;
}

const EMPTY_BANNER: BannerState = {
  enabled: false,
  message: "",
  code: "",
  href: "/checkout?tier=elite&billing=yearly",
  expiresAt: null,
};

const COLUMNS = [
  { key: "code", label: "Code", w: "1.4fr" },
  { key: "discount", label: "Discount", w: "1.2fr" },
  { key: "used", label: "Used", w: "1fr" },
  { key: "expires", label: "Expires", w: "1.2fr" },
  { key: "status", label: "Status", w: "0.9fr" },
  { key: "actions", label: "", w: "120px", align: "right" as const },
];

function discountLabel(c: CouponRow): string {
  if (c.percentOff) return `${c.percentOff}% off`;
  if (c.amountOff && c.currency)
    return `${(c.amountOff / 100).toFixed(2)} ${c.currency.toUpperCase()} off`;
  return "—";
}

// datetime-local needs local-time "YYYY-MM-DDTHH:mm"; toISOString would shift it.
function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function CouponsClient() {
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [newCode, setNewCode] = useState("");
  const [newPercent, setNewPercent] = useState("20");
  const [newExpiry, setNewExpiry] = useState("");
  const [newMax, setNewMax] = useState("");
  const [creating, setCreating] = useState(false);
  const [showCoupon, setShowCoupon] = useState(false);
  // On create, also surface the code as the sliding site banner (opt-out).
  const [promoteBanner, setPromoteBanner] = useState(true);

  const [banner, setBanner] = useState<BannerState>(EMPTY_BANNER);
  const [savingBanner, setSavingBanner] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [cRes, bRes] = await Promise.all([
        fetch("/api/admin/coupons"),
        fetch("/api/admin/banner"),
      ]);
      if (cRes.ok) {
        const data = await cRes.json();
        setCoupons(data.coupons ?? []);
      }
      if (bRes.ok) {
        const data = await bRes.json();
        if (data.banner) {
          setBanner({
            enabled: data.banner.enabled,
            message: data.banner.message,
            code: data.banner.code,
            href: data.banner.href,
            expiresAt: data.banner.expiresAt,
          });
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const createCoupon = async () => {
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: newCode,
          percentOff: Number(newPercent),
          expiresAt: newExpiry ? new Date(newExpiry).toISOString() : undefined,
          maxRedemptions: newMax ? Number(newMax) : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Could not create the coupon.");
        return;
      }
      if (promoteBanner) {
        const code = newCode.toUpperCase();
        const bannerBody: BannerState = {
          enabled: true,
          message: `${Number(newPercent)}% off your plan with code ${code}`,
          code,
          href: banner.href || EMPTY_BANNER.href,
          expiresAt: newExpiry ? new Date(newExpiry).toISOString() : null,
        };
        await fetch("/api/admin/banner", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(bannerBody),
        }).catch(() => {});
        setBanner(bannerBody);
      }
      setNotice(
        promoteBanner
          ? `Coupon ${data.code} created and live on the site banner.`
          : `Coupon ${data.code} created.`,
      );
      setNewCode("");
      setNewExpiry("");
      setNewMax("");
      setShowCoupon(false);
      await load();
    } finally {
      setCreating(false);
    }
  };

  const toggleCoupon = async (row: CouponRow) => {
    const res = await fetch("/api/admin/coupons", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: row.id, active: !row.active }),
    });
    if (res.ok) {
      setCoupons((prev) =>
        prev.map((c) => (c.id === row.id ? { ...c, active: !row.active } : c)),
      );
    }
  };

  const saveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBanner(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/banner", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(banner),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Could not save the banner.");
        return;
      }
      setNotice(banner.enabled ? "Banner is live." : "Banner saved (disabled).");
    } finally {
      setSavingBanner(false);
    }
  };

  const rows: CrmRow[] = coupons.map((c) => ({
    id: c.id,
    cells: [
      { k: "mono", text: c.code },
      {
        k: "node",
        node: (
          <span>
            <span className="crmx-pill accent">{discountLabel(c)}</span>
            {c.duration === "forever" ? (
              <span className="crmx-cell-sub" style={{ marginLeft: 6 }}>recurring</span>
            ) : null}
          </span>
        ),
      },
      { k: "mono", text: `${c.timesRedeemed}${c.maxRedemptions ? ` / ${c.maxRedemptions}` : ""}`, color: "var(--c-muted)" },
      {
        k: "mono",
        text: c.expiresAt
          ? new Date(c.expiresAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
          : "Never",
        color: "var(--c-muted)",
      },
      c.active
        ? { k: "status", label: "Active", tone: "ok" }
        : { k: "status", label: "Off", tone: "default" },
      {
        k: "node",
        node: (
          <span style={{ display: "flex", justifyContent: "flex-end" }}>
            <button type="button" onClick={() => toggleCoupon(c)} className="cos-btn ghost">
              {c.active ? "Deactivate" : "Reactivate"}
            </button>
          </span>
        ),
      },
    ],
  }));

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<Ticket className="h-[18px] w-[18px]" aria-hidden="true" />}
        title="Coupons & banner"
        sub="Codes are created in Stripe and work at checkout immediately. The banner shows the active offer to every marketing visitor, with a real countdown."
        actions={
          <button
            type="button"
            className="cos-btn primary"
            onClick={() => {
              setError(null);
              setShowCoupon(true);
            }}
          >
            New coupon
          </button>
        }
      />

      {/* New coupon modal */}
      <CrmModal
        open={showCoupon}
        title="New coupon"
        sub="Created in Stripe and live at checkout immediately"
        onClose={() => setShowCoupon(false)}
        onSubmit={createCoupon}
        submitLabel="Create coupon"
        submitting={creating}
        error={error}
      >
        <div className="crmx-modal-grid">
          <CrmField label="Code" htmlFor="coupon-code">
            <CrmInput
              id="coupon-code"
              value={newCode}
              required
              placeholder="LAUNCH20"
              onChange={(e) => setNewCode(e.target.value.toUpperCase())}
              autoFocus
            />
          </CrmField>
          <CrmField label="% off" htmlFor="coupon-percent">
            <CrmInput
              id="coupon-percent"
              type="number"
              min={1}
              max={100}
              required
              value={newPercent}
              onChange={(e) => setNewPercent(e.target.value)}
            />
          </CrmField>
          <CrmField label="Expires (optional)" htmlFor="coupon-expiry">
            <CrmInput
              id="coupon-expiry"
              type="datetime-local"
              value={newExpiry}
              onChange={(e) => setNewExpiry(e.target.value)}
            />
          </CrmField>
          <CrmField label="Max uses (optional)" htmlFor="coupon-max">
            <CrmInput
              id="coupon-max"
              type="number"
              min={1}
              value={newMax}
              placeholder="Unlimited"
              onChange={(e) => setNewMax(e.target.value)}
            />
          </CrmField>
          <div className="crmx-field full">
            <div className="crmx-checkrow">
              <div className="body">
                <div className="t">Show as site banner</div>
                <div className="s">Display this code as the sliding discount bar on the marketing site</div>
              </div>
              <Toggle
                on={promoteBanner}
                onClick={() => setPromoteBanner((v) => !v)}
                label="Show as site banner"
              />
            </div>
          </div>
        </div>
      </CrmModal>

      {(error || notice) && (
        <p
          className="rounded-md border px-4 py-2.5 text-sm"
          style={
            error
              ? { borderColor: "var(--c-crit-soft)", background: "var(--c-crit-soft)", color: "var(--c-crit)" }
              : { borderColor: "var(--c-ok-soft)", background: "var(--c-ok-soft)", color: "var(--c-ok)" }
          }
          role="status"
        >
          {error ?? notice}
        </p>
      )}

      {/* Banner editor — stays inline as a card */}
      <div className="crmx-card" style={{ padding: "18px 20px" }}>
        <h2 className="crmx-cell-text strong" style={{ fontSize: 14, marginBottom: 14 }}>
          Landing discount banner
        </h2>
        <form onSubmit={saveBanner}>
          <div className="crmx-modal-grid">
            <CrmField label="Message" htmlFor="banner-message" full>
              <CrmInput
                id="banner-message"
                value={banner.message}
                maxLength={160}
                placeholder="Launch week: 20% off Elite yearly"
                onChange={(e) => setBanner((b) => ({ ...b, message: e.target.value }))}
              />
            </CrmField>
            <CrmField label="Promo code shown" htmlFor="banner-code">
              <CrmInput
                id="banner-code"
                value={banner.code}
                placeholder="LAUNCH20"
                onChange={(e) => setBanner((b) => ({ ...b, code: e.target.value.toUpperCase() }))}
              />
            </CrmField>
            <CrmField label="Deadline (real)" htmlFor="banner-deadline">
              <CrmInput
                id="banner-deadline"
                type="datetime-local"
                value={toLocalInput(banner.expiresAt)}
                onChange={(e) =>
                  setBanner((b) => ({
                    ...b,
                    expiresAt: e.target.value ? new Date(e.target.value).toISOString() : null,
                  }))
                }
              />
            </CrmField>
            <CrmField label="CTA target" htmlFor="banner-href" full>
              <CrmInput
                id="banner-href"
                value={banner.href}
                onChange={(e) => setBanner((b) => ({ ...b, href: e.target.value }))}
              />
            </CrmField>
            <div className="crmx-field full">
              <div className="crmx-checkrow">
                <div className="body">
                  <div className="t">Banner enabled</div>
                  <div className="s">Show this offer to every marketing visitor</div>
                </div>
                <Toggle
                  on={banner.enabled}
                  onClick={() => setBanner((b) => ({ ...b, enabled: !b.enabled }))}
                  label="Banner enabled"
                />
              </div>
            </div>
          </div>
          <div className="mt-4 flex">
            <button type="submit" disabled={savingBanner} className="cos-btn primary ml-auto">
              {savingBanner ? "Saving..." : "Save banner"}
            </button>
          </div>
        </form>
      </div>

      {/* Coupon list */}
      <CrmList
        columns={COLUMNS}
        rows={rows}
        minWidth={680}
        empty={loading ? "Loading…" : "No coupons yet. Create the first one above."}
      />
    </div>
  );
}

