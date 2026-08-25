"use client";

// Blog OS — lead-magnet capture (Conversion). Client form posting a REAL lead to
// /api/leads (source "lead_magnet"). Reuses .blk-magnet from blog-os.css. The
// formType picks the button label + lead source label and an optional phone
// field. The requested asset is transactional; marketing is a separate,
// optional opt-in. When enabled, UTM params from the current URL are forwarded
// in meta. Success swaps the form for the design's confirmation (.mg-done).
import { useState } from "react";
import { Icon } from "@/components/blog-blocks/Icon";
import type { LeadMagnetBlock as LeadMagnetBlockT, LeadFormType } from "@/lib/blog-blocks/types";
import { hasAnalyticsConsent } from "@/lib/consent";

type FormState = "idle" | "busy" | "done" | "error";

const FORM_COPY: Record<LeadFormType, { button: string; badge: string }> = {
  dl: { button: "Send me the download", badge: "Free download" },
  nl: { button: "Subscribe", badge: "Newsletter" },
  call: { button: "Book my call", badge: "Free strategy call" },
  demo: { button: "Request a demo", badge: "Live demo" },
  wait: { button: "Join the waitlist", badge: "Waitlist" },
  disc: { button: "Claim my discount", badge: "Members-only offer" },
};

function readUtm(): Record<string, string> {
  if (typeof window === "undefined") return {};
  if (!hasAnalyticsConsent()) return {};
  const params = new URLSearchParams(window.location.search);
  const out: Record<string, string> = {};
  for (const key of ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"]) {
    const v = params.get(key);
    if (v) out[key] = v.slice(0, 120);
  }
  return out;
}

export default function LeadMagnetBlock({
  block,
  articleSlug,
}: {
  block: LeadMagnetBlockT;
  articleSlug?: string;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [state, setState] = useState<FormState>("idle");

  const formType: LeadFormType = block.formType ?? "dl";
  const copy = FORM_COPY[formType];
  const button = block.buttonLabel?.trim() || copy.button;
  const magnet = block.magnet?.trim() || block.title;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (state === "busy") return;
    setState("busy");
    const utm = block.utm ? readUtm() : {};
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          ...(name.trim() ? { name } : {}),
          ...(block.phone && phone.trim() ? { phone } : {}),
          source: "lead_magnet",
          leadMagnet: magnet,
          marketingConsent: consent,
          ...(articleSlug ? { articleSlug } : {}),
          meta: { formType, ...utm },
        }),
      });
      setState(res.ok ? "done" : "error");
    } catch {
      setState("error");
    }
  };

  return (
    <div className="blk-magnet">
      <div>
        <span className="mg-badge">
          <Icon name="magnet" size={11} />
          {copy.badge}
        </span>
        <h4>{block.title}</h4>
        {block.blurb ? <p className="sub">{block.blurb}</p> : null}
      </div>
      {state === "done" ? (
        <div className="mg-done">
          <div className="big" aria-hidden="true">
            <Icon name="check" size={30} />
          </div>
          <div className="h">You&apos;re all set</div>
          <div className="s">{email ? `Confirmation sent to ${email}.` : "Check your inbox."}</div>
        </div>
      ) : (
        <form onSubmit={submit}>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            aria-label="Your name"
            autoComplete="name"
          />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@yourserver.gg"
            aria-label="Email address"
            aria-invalid={state === "error" || undefined}
            autoComplete="email"
          />
          {block.phone ? (
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone (optional)"
              aria-label="Phone number"
              autoComplete="tel"
            />
          ) : null}
          <button
            type="submit"
            className="mg-btn"
            disabled={state === "busy"}
          >
            {state === "busy" ? "…" : button}
          </button>
          <label className="consent">
            <input
              type="checkbox"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
              aria-label="Receive occasional coaching emails"
            />
            <span>Also send occasional FiveMCoach guidance. Optional; unsubscribe anytime.</span>
          </label>
          {state === "error" ? (
            <>
              <p className="consent" role="alert" style={{ opacity: 1 }}>
                Something went wrong. Check the address and try again.
              </p>
              <span className="sr-only">Submission failed, try again</span>
            </>
          ) : null}
        </form>
      )}
    </div>
  );
}
