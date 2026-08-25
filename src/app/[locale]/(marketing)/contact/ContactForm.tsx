"use client";

import { FormEvent, useEffect, useState } from "react";
import { trackMarketingEvent } from "@/lib/analytics";
import { hasAnalyticsConsent, onConsentChange } from "@/lib/consent";
import { decodeFirstTouch, FIRST_TOUCH_COOKIE } from "@/lib/attribution";
import styles from "../_acquisition/Acquisition.module.css";

interface AttributionSnapshot {
  firstTouchSource: string;
  firstTouchPath: string;
  firstTouchAt: string;
  currentPath: string;
  referrer: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmContent: string;
  utmTerm: string;
}

const EMPTY_ATTRIBUTION: AttributionSnapshot = {
  firstTouchSource: "direct",
  firstTouchPath: "/contact",
  firstTouchAt: "",
  currentPath: "/contact",
  referrer: "",
  utmSource: "",
  utmMedium: "",
  utmCampaign: "",
  utmContent: "",
  utmTerm: "",
};

function readAttribution(): AttributionSnapshot {
  if (!hasAnalyticsConsent()) {
    return { ...EMPTY_ATTRIBUTION, currentPath: window.location.pathname };
  }

  const params = new URLSearchParams(window.location.search);
  const currentPath = `${window.location.pathname}${window.location.search}`;
  const utmSource = params.get("utm_source") ?? "";
  const currentSource = utmSource || (document.referrer ? "referral" : "direct");

  let stored = null;
  try {
    stored = decodeFirstTouch(
      window.localStorage.getItem(FIRST_TOUCH_COOKIE) ?? undefined,
    );
  } catch {
    // Attribution is useful context, never a reason to block the contact form.
  }

  return {
    firstTouchSource: stored?.source ?? currentSource,
    firstTouchPath: stored?.path ?? currentPath,
    firstTouchAt: stored?.ts ?? "",
    currentPath,
    referrer: document.referrer,
    utmSource,
    utmMedium: params.get("utm_medium") ?? "",
    utmCampaign: params.get("utm_campaign") ?? "",
    utmContent: params.get("utm_content") ?? "",
    utmTerm: params.get("utm_term") ?? "",
  };
}

export function ContactForm() {
  const [attribution, setAttribution] = useState<AttributionSnapshot>(EMPTY_ATTRIBUTION);
  const [state, setState] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [status, setStatus] = useState("");

  useEffect(() => {
    const refresh = () => setAttribution(readAttribution());
    refresh();
    return onConsentChange(refresh);
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);

    // Quietly accept obvious bot submissions without creating a lead.
    if (String(formData.get("companyWebsite") ?? "").trim()) {
      setState("success");
      setStatus("Your inquiry has been received.");
      form.reset();
      return;
    }

    setState("submitting");
    setStatus("Sending your inquiry…");

    const value = (name: string) => String(formData.get(name) ?? "").trim();
    const transactionalConsent = formData.get("transactionalConsent") === "on";
    const marketingConsent = formData.get("marketingConsent") === "on";
    const message = [
      value("objective"),
      value("message"),
      `Project: ${value("projectType")} · Stage: ${value("projectStage")}`,
      `Budget: ${value("budgetRange")} · Start: ${value("startDate")}`,
      `Preferred contact: ${value("preferredContact")} · Heard from: ${value("heardFrom")}`,
    ].filter(Boolean).join("\n\n");

    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: value("email"),
          name: value("name"),
          phone: value("phone") || undefined,
          discordUsername: value("discord") || undefined,
          source: "contact_form",
          leadMagnet: "public-contact-form",
          message,
          meta: {
            ...attribution,
            projectType: value("projectType"),
            projectStage: value("projectStage"),
            objective: value("objective"),
            budgetRange: value("budgetRange"),
            startDate: value("startDate"),
            preferredContact: value("preferredContact"),
            heardFrom: value("heardFrom"),
            transactionalConsent,
            marketingConsent,
          },
        }),
      });

      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(result.error || "The inquiry could not be sent.");

      setState("success");
      setStatus("Your inquiry is saved. We will use your preferred contact method for the next step.");
      trackMarketingEvent("lead_submit", {
        form: "contact",
        source: "contact-form",
        current_path: window.location.pathname,
        first_touch_source: attribution.firstTouchSource,
      });
      form.reset();
    } catch (error) {
      setState("error");
      setStatus(error instanceof Error ? error.message : "The inquiry could not be sent. Please try again.");
    }
  }

  return (
    <form className={styles.formCard} onSubmit={handleSubmit}>
      <div className={styles.formGrid}>
        <div className={styles.honeypot} aria-hidden="true">
          <label htmlFor="companyWebsite">Company website</label>
          <input id="companyWebsite" name="companyWebsite" tabIndex={-1} autoComplete="off" />
        </div>

        <div className={styles.field}>
          <label htmlFor="contact-name">Name *</label>
          <input id="contact-name" name="name" autoComplete="name" maxLength={120} required />
        </div>
        <div className={styles.field}>
          <label htmlFor="contact-email">Email *</label>
          <input id="contact-email" name="email" type="email" autoComplete="email" inputMode="email" required />
        </div>
        <div className={styles.field}>
          <label htmlFor="contact-project-type">Project type *</label>
          <select id="contact-project-type" name="projectType" required defaultValue="">
            <option value="" disabled>Select one</option>
            <option>FiveM server</option>
            <option>FiveM resource</option>
            <option>Tebex store or website</option>
            <option>Performance or security</option>
            <option>Training or membership</option>
            <option>Other</option>
          </select>
        </div>
        <div className={styles.fullField}>
          <label htmlFor="contact-objective">What can we help with? *</label>
          <input
            id="contact-objective"
            name="objective"
            maxLength={240}
            placeholder="For example: fix a resource conflict or plan a server launch"
            required
          />
        </div>
        <div className={styles.fullField}>
          <label htmlFor="contact-message">A little more detail *</label>
          <textarea
            id="contact-message"
            name="message"
            maxLength={1200}
            placeholder="A few sentences is enough. Tell us what is happening and what a useful next step looks like."
            required
          />
        </div>

        <details className={styles.optionalDetails}>
          <summary>Share more context (optional)</summary>
          <div className={styles.optionalFields}>
            <div className={styles.field}>
              <label htmlFor="contact-discord">Discord username</label>
              <input id="contact-discord" name="discord" autoComplete="off" maxLength={80} />
            </div>
            <div className={styles.field}>
              <label htmlFor="contact-phone">Phone (optional)</label>
              <input id="contact-phone" name="phone" type="tel" autoComplete="tel" inputMode="tel" maxLength={40} />
            </div>
            <div className={styles.field}>
              <label htmlFor="contact-stage">Current stage</label>
              <select id="contact-stage" name="projectStage" defaultValue="">
                <option value="">Select one</option>
                <option>Researching</option>
                <option>Planning</option>
                <option>Building</option>
                <option>Blocked</option>
                <option>Live and improving</option>
              </select>
            </div>
            <div className={styles.field}>
              <label htmlFor="contact-budget">Budget range</label>
              <select id="contact-budget" name="budgetRange" defaultValue="">
                <option value="">Select one</option>
                <option>Under €500</option>
                <option>€500 to €1,199</option>
                <option>€1,200 to €2,999</option>
                <option>€3,000 to €5,999</option>
                <option>€6,000+</option>
                <option>Not sure yet</option>
              </select>
            </div>
            <div className={styles.field}>
              <label htmlFor="contact-start">Intended start</label>
              <select id="contact-start" name="startDate" defaultValue="">
                <option value="">Select one</option>
                <option>Within 2 weeks</option>
                <option>Within 30 days</option>
                <option>Within 1 to 3 months</option>
                <option>Later than 3 months</option>
                <option>Researching only</option>
              </select>
            </div>
            <div className={styles.field}>
              <label htmlFor="contact-method">Preferred contact method</label>
              <select id="contact-method" name="preferredContact" defaultValue="Email">
                <option>Email</option>
                <option>Discord</option>
                <option>Phone</option>
              </select>
            </div>
            <div className={styles.field}>
              <label htmlFor="contact-source">How did you hear about us?</label>
              <select id="contact-source" name="heardFrom" defaultValue="">
                <option value="">Select one</option>
                <option>Google Search</option>
                <option>YouTube</option>
                <option>Discord</option>
                <option>Referral</option>
                <option>Quasar Store</option>
                <option>Social media</option>
                <option>Other</option>
              </select>
            </div>
          </div>
        </details>

        <label className={styles.consentRow}>
          <input name="transactionalConsent" type="checkbox" required />
          <span>I agree to receive transactional messages about this inquiry and understand that submitting this form does not create a service agreement. *</span>
        </label>
        <label className={styles.consentRow}>
          <input name="marketingConsent" type="checkbox" />
          <span>I would also like occasional FiveMCoach product and educational updates. Optional.</span>
        </label>

        <div className={styles.submitRow}>
          <button className={styles.submitButton} type="submit" disabled={state === "submitting"}>
            {state === "submitting" ? "Sending inquiry…" : "Send inquiry"}
          </button>
          <p className={styles.status} role="status" aria-live="polite" data-kind={state === "idle" ? undefined : state}>
            {status}
          </p>
        </div>
      </div>
    </form>
  );
}
