"use client";

import { useId, useState } from "react";

type FormState = "idle" | "busy" | "done" | "error";

async function submitInquiry(payload: Record<string, unknown>): Promise<void> {
  const response = await fetch("/api/leads", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const result = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(result?.error || "We could not save your request. Please try again.");
  }
}

function Status({ state, error }: { state: FormState; error: string }) {
  if (state === "idle" || state === "busy") return null;
  return (
    <p className="companyFormStatus" role="status" aria-live="polite">
      {state === "done" ? "Thanks — your request has been saved for review." : error}
    </p>
  );
}

export function PartnerInquiryForm() {
  const formId = useId();
  const [state, setState] = useState<FormState>("idle");
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state === "busy") return;
    setState("busy");
    setError("");
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      await submitInquiry({
        source: "partner_inquiry",
        name: data.get("name"),
        email: data.get("email"),
        message: data.get("proposal"),
        companyWebsite: data.get("companyWebsite"),
        transactionalConsent: true,
        marketingConsent: data.get("marketingConsent") === "on",
        meta: {
          company: data.get("company"),
          companyUrl: data.get("companyUrl"),
          collaborationType: data.get("collaborationType"),
          memberBenefit: data.get("memberBenefit"),
          currentPath: window.location.pathname,
          marketingConsent: data.get("marketingConsent") === "on",
        },
      });
      form.reset();
      setState("done");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "We could not save your request.");
      setState("error");
    }
  }

  return (
    <form className="companyForm" onSubmit={submit} aria-busy={state === "busy"}>
      <div className="companyFormGrid">
        <label htmlFor={`${formId}-partner-name`}>Name<input id={`${formId}-partner-name`} name="name" required maxLength={120} autoComplete="name" /></label>
        <label htmlFor={`${formId}-partner-email`}>Email<input id={`${formId}-partner-email`} name="email" type="email" required maxLength={254} autoComplete="email" /></label>
        <label htmlFor={`${formId}-partner-company`}>Company<input id={`${formId}-partner-company`} name="company" required maxLength={160} autoComplete="organization" /></label>
        <label htmlFor={`${formId}-partner-url`}>Website<input id={`${formId}-partner-url`} name="companyUrl" type="url" required maxLength={500} placeholder="https://" /></label>
      </div>
      <label htmlFor={`${formId}-partner-type`}>Collaboration type<select id={`${formId}-partner-type`} name="collaborationType" required defaultValue=""><option value="" disabled>Select one</option><option>Education or content</option><option>Member benefit</option><option>Product or service collaboration</option><option>Event or community</option><option>Other</option></select></label>
      <label htmlFor={`${formId}-partner-proposal`}>Proposal<textarea id={`${formId}-partner-proposal`} name="proposal" required maxLength={2000} rows={4} placeholder="What would we do together?" /></label>
      <label htmlFor={`${formId}-partner-benefit`}>How would members benefit?<textarea id={`${formId}-partner-benefit`} name="memberBenefit" required maxLength={1200} rows={3} /></label>
      <label className="companyHoneypot" aria-hidden="true">Company website<input name="companyWebsite" tabIndex={-1} autoComplete="off" /></label>
      <label className="companyConsent"><input type="checkbox" name="marketingConsent" /> <span>Send me The FiveM Builder Brief.</span></label>
      <button className="companySubmit" type="submit" disabled={state === "busy"}>{state === "busy" ? "Sending…" : "Send partnership proposal"}</button>
      <Status state={state} error={error} />
    </form>
  );
}

export function TalentInquiryForm() {
  const formId = useId();
  const [state, setState] = useState<FormState>("idle");
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state === "busy") return;
    setState("busy");
    setError("");
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      await submitInquiry({
        source: "talent_inquiry",
        name: data.get("name"),
        email: data.get("email"),
        discordUsername: data.get("discordUsername"),
        message: data.get("note"),
        companyWebsite: data.get("companyWebsite"),
        transactionalConsent: true,
        marketingConsent: data.get("marketingConsent") === "on",
        meta: {
          area: data.get("area"),
          collaborationPreference: data.get("collaborationPreference"),
          fivemExperience: data.get("fivemExperience"),
          proofUrl: data.get("proofUrl"),
          availability: data.get("availability"),
          currentPath: window.location.pathname,
          marketingConsent: data.get("marketingConsent") === "on",
        },
      });
      form.reset();
      setState("done");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "We could not save your request.");
      setState("error");
    }
  }

  return (
    <form className="companyForm" onSubmit={submit} aria-busy={state === "busy"}>
      <div className="companyFormGrid">
        <label htmlFor={`${formId}-talent-name`}>Name<input id={`${formId}-talent-name`} name="name" required maxLength={120} autoComplete="name" /></label>
        <label htmlFor={`${formId}-talent-email`}>Email<input id={`${formId}-talent-email`} name="email" type="email" required maxLength={254} autoComplete="email" /></label>
        <label htmlFor={`${formId}-talent-discord`}>Discord username <span>(optional)</span><input id={`${formId}-talent-discord`} name="discordUsername" maxLength={100} /></label>
        <label htmlFor={`${formId}-talent-proof`}>Best proof of work<input id={`${formId}-talent-proof`} name="proofUrl" type="url" required maxLength={500} placeholder="https://" /></label>
        <label htmlFor={`${formId}-talent-area`}>Area<select id={`${formId}-talent-area`} name="area" required defaultValue=""><option value="" disabled>Select one</option><option>Educator or mentor</option><option>Developer or reviewer</option><option>Community, support, or content</option></select></label>
        <label htmlFor={`${formId}-talent-relationship`}>Collaboration preference<select id={`${formId}-talent-relationship`} name="collaborationPreference" required defaultValue=""><option value="" disabled>Select one</option><option>Freelance</option><option>One-off project</option><option>Future role</option></select></label>
      </div>
      <label htmlFor={`${formId}-talent-experience`}>FiveM experience<textarea id={`${formId}-talent-experience`} name="fivemExperience" required maxLength={1600} rows={4} placeholder="What have you built, taught, reviewed, or supported?" /></label>
      <label htmlFor={`${formId}-talent-availability`}>Availability<input id={`${formId}-talent-availability`} name="availability" required maxLength={200} placeholder="For example: 10 hours/week" /></label>
      <label htmlFor={`${formId}-talent-note`}>Anything else? <span>(optional)</span><textarea id={`${formId}-talent-note`} name="note" maxLength={1200} rows={3} /></label>
      <label className="companyHoneypot" aria-hidden="true">Company website<input name="companyWebsite" tabIndex={-1} autoComplete="off" /></label>
      <label className="companyConsent"><input type="checkbox" name="marketingConsent" /> <span>Send me The FiveM Builder Brief.</span></label>
      <button className="companySubmit" type="submit" disabled={state === "busy"}>{state === "busy" ? "Sending…" : "Join the talent network"}</button>
      <Status state={state} error={error} />
    </form>
  );
}
