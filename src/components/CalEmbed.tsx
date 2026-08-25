"use client";

import { useEffect, useRef, useState } from "react";

// Cal.com scheduling embeds. One owner calendar ("kishi/fivemaudit") surfaced
// wherever a buyer might want a call: enterprise post-purchase, the quiz
// Enterprise result, the FAQ, and the footer.
//
// - <CalInlineEmbed/> renders the full month-view scheduler inline.
// - <CalBookButton/> renders a button that opens the scheduler in a popup
//   (use this in global/always-present spots like the footer so we don't mount
//   a heavy calendar on every page).

const DEFAULT_CAL_LINK = "kishi/fivemaudit";
const DEFAULT_NAMESPACE = "fivemaudit";

/* eslint-disable @typescript-eslint/no-explicit-any */
// Vendor bootstrap, transcribed from the official Cal.com embed snippet. It is
// idempotent (guards on `cal.loaded`) so calling it from multiple components is
// safe. Kept loosely typed because the embed global is untyped.
function ensureCal(): any {
  const w = window as any;
  (function (C: any, A: string, L: string) {
    const p = function (a: any, ar: any) {
      a.q.push(ar);
    };
    const d = C.document;
    C.Cal =
      C.Cal ||
      function (...args: any[]) {
        const cal = C.Cal;
        const ar = args;
        if (!cal.loaded) {
          cal.ns = {};
          cal.q = cal.q || [];
          d.head.appendChild(d.createElement("script")).src = A;
          cal.loaded = true;
        }
        if (ar[0] === L) {
          const api: any = function (...a: any[]) {
            p(api, a);
          };
          const namespace = ar[1];
          api.q = api.q || [];
          if (typeof namespace === "string") {
            cal.ns[namespace] = cal.ns[namespace] || api;
            p(cal.ns[namespace], ar);
            p(cal, ["initNamespace", namespace]);
          } else p(cal, ar);
          return;
        }
        p(cal, ar);
      };
  })(w, "https://app.cal.com/embed/embed.js", "init");
  return w.Cal;
}

function initNamespace(namespace: string): any {
  const Cal = ensureCal();
  Cal("init", namespace, { origin: "https://app.cal.com" });
  Cal.ns[namespace]("ui", { hideEventTypeDetails: false, layout: "month_view" });
  return Cal;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

interface CalInlineEmbedProps {
  calLink?: string;
  namespace?: string;
  className?: string;
  minHeight?: number;
}

export function CalInlineEmbed({
  calLink = DEFAULT_CAL_LINK,
  namespace = DEFAULT_NAMESPACE,
  className,
  minHeight = 620,
}: CalInlineEmbedProps) {
  const elementId = `cal-inline-${namespace}`;

  useEffect(() => {
    const Cal = initNamespace(namespace);
    Cal.ns[namespace]("inline", {
      elementOrSelector: `#${elementId}`,
      config: { layout: "month_view", useSlotsViewOnSmallScreen: "true" },
      calLink,
    });
  }, [calLink, namespace, elementId]);

  return (
    <div
      id={elementId}
      className={className}
      style={{ width: "100%", minHeight, overflow: "auto" }}
    />
  );
}

interface CalBookButtonProps {
  children: React.ReactNode;
  className?: string;
  calLink?: string;
  namespace?: string;
  /** Extra Cal config merged over the layout default (e.g. { notes: "Service: X" }
      prefills the booking's notes question; harmless if the event lacks one). */
  config?: Record<string, string>;
  /** Fires when the trigger is clicked, alongside opening the scheduler popup. */
  onClick?: () => void;
}

export function CalBookButton({
  children,
  className,
  calLink = DEFAULT_CAL_LINK,
  namespace = DEFAULT_NAMESPACE,
  config,
  onClick,
}: CalBookButtonProps) {
  // Lazy-load embed.js on first intent (hover/focus/touch) instead of on mount,
  // so the ~24KB vendor script never enters the landing's critical path for
  // visitors who never reach for a call. Init is idempotent; hover reliably
  // precedes click, so the data-cal-link popup is wired by the time it fires.
  const readyRef = useRef(false);
  const prime = () => {
    if (readyRef.current) return;
    readyRef.current = true;
    initNamespace(namespace);
  };
  const mergedConfig = { layout: "month_view", ...config };

  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        prime();
        onClick?.();
        // The data-cal-link auto-bind can miss the very first tap (it binds after
        // embed.js loads, which this same tap triggers). Open via the API queue
        // too; it flushes once embed.js is ready, so the first tap opens reliably.
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- embed global is untyped (see ensureCal)
        const w = window as any;
        w.Cal?.ns?.[namespace]?.("modal", { calLink, config: mergedConfig });
      }}
      onPointerEnter={prime}
      onFocus={prime}
      onTouchStart={prime}
      data-cal-namespace={namespace}
      data-cal-link={calLink}
      data-cal-config={JSON.stringify(mergedConfig)}
    >
      {children}
    </button>
  );
}

interface VipCallBookButtonProps {
  children: React.ReactNode;
  className?: string;
  disabled?: boolean;
  onClick?: () => void;
}

interface VipCallBookingResponse {
  reservationId?: string;
  status?: "requested";
  remaining?: number;
  error?: string;
}

/** Records a user-bound VIP call request after the server atomically claims quota. */
export function VipCallBookButton({
  children,
  className,
  disabled = false,
  onClick,
}: VipCallBookButtonProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const requestIdRef = useRef<string | null>(null);

  async function requestVipCall() {
    if (disabled || loading) return;
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      requestIdRef.current ??= crypto.randomUUID();
      const response = await fetch("/api/booking/vip-call", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId: requestIdRef.current }),
      });
      const result = (await response.json().catch(() => ({}))) as VipCallBookingResponse;
      if (!response.ok || !result.reservationId) {
        throw new Error(result.error || "The call request could not be recorded.");
      }

      requestIdRef.current = null;
      setSuccess("Request received. We will contact you to arrange the private call.");
      onClick?.();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The call request could not be recorded.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className={className}
        disabled={disabled || loading}
        aria-busy={loading}
        onClick={() => void requestVipCall()}
      >
        {loading ? "Recording call request…" : children}
      </button>
      {success ? <span role="status">{success}</span> : null}
      {error ? <span role="alert">{error}</span> : null}
    </>
  );
}

export default CalInlineEmbed;
