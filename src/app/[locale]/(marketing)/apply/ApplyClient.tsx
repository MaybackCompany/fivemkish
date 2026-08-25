"use client";

import { useState, type FormEvent } from "react";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  CircleHelp,
  Send,
} from "@/components/icons";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLocale } from "next-intl";
import { localizedPath } from "@/lib/member-navigation";
import { trackMarketingEvent } from "@/lib/analytics";
import {
  applicationService,
  serviceBundleLabel,
  serviceBundleSlugs,
  serviceLabel,
} from "@/lib/service-catalog";
import styles from "../_operational/operational-pages.module.css";

type QualificationStatus = "qualified" | "review" | "not_qualified";
type SubmissionState = "idle" | "submitting" | "error";

const SCOPE_OPTIONS = [
  ["", "Select the closest scope"],
  ["scoped_fix", "Scoped fix, installation, optimization, security, Tebex or website work"],
  ["advanced_custom_resource", "Advanced custom resource or multi-system integration"],
  ["server_setup", "Server setup or substantial rebuild"],
  ["full_custom_server", "Full custom server or multiple workstreams"],
  ["ongoing_partnership", "Ongoing development partnership"],
] as const;

const BUDGET_OPTIONS = [
  ["", "Select a budget range"],
  ["under_500", "Under €500"],
  ["500_1199", "€500–€1,199"],
  ["1200_1499", "€1,200–€1,499"],
  ["1500_2999", "€1,500–€2,999"],
  ["3000_5999", "€3,000–€5,999"],
  ["6000_plus", "€6,000+"],
] as const;

const ENTERPRISE_CAL_URL =
  process.env.NEXT_PUBLIC_ENTERPRISE_CAL_LINK?.trim() ||
  "https://cal.com/kishi/fivemaudit";
const DISCORD_URL = process.env.NEXT_PUBLIC_DISCORD_INVITE?.trim() || "";

function ResultScreen({
  status,
  serviceSlug,
}: {
  status: QualificationStatus;
  serviceSlug: string | null;
}) {
  const locale = useLocale();
  const isService = Boolean(serviceSlug);
  const content = {
    qualified: {
      eyebrow: "Initial fit confirmed",
      title: "Your project qualifies for a call.",
      body: `Your scope, budget and intended start window meet the initial ${isService ? "service" : "Enterprise"} criteria. The next step is a project call so the request can be reviewed in detail.`,
      icon: <CheckCircle2 aria-hidden="true" />,
    },
    review: {
      eyebrow: "Manual review",
      title: "Your request needs a scope review.",
      body: `Your budget range overlaps the current ${isService ? "service" : "Enterprise"} floor. The application is saved and will be reviewed before a next step is offered.`,
      icon: <CircleHelp aria-hidden="true" />,
    },
    not_qualified: {
      eyebrow: "A better starting point",
      title: `${isService ? "This service" : "Enterprise"} is not the right next step yet.`,
      body: `Your current budget or start window does not meet the ${isService ? "service" : "Enterprise"} criteria. You can still move forward with Membership, VIP or a smaller scoped service.`,
      icon: <CircleHelp aria-hidden="true" />,
    },
  }[status];

  return (
    <main id="main-content" className={`${styles.page} ${styles.confirmationPage}`}>
      <section className={styles.confirmationCard} aria-labelledby="apply-result-title">
        <div className={styles.confirmationIcon}>{content.icon}</div>
        <p className={styles.eyebrow}>{content.eyebrow}</p>
        <h1 id="apply-result-title" className={styles.title}>{content.title}</h1>
        <p className={styles.lede}>{content.body}</p>

        {status === "qualified" ? (
          <div className={styles.actions}>
            <a className={styles.primaryButton} href={ENTERPRISE_CAL_URL} target="_blank" rel="noreferrer">
              <CalendarDays aria-hidden="true" />
              Choose a call time
            </a>
            <Link className={styles.secondaryButton} href={localizedPath(locale, "/contact")}>Contact us</Link>
          </div>
        ) : status === "not_qualified" ? (
          <div className={styles.resultGrid} aria-label="Other ways to move forward">
            <Link href={localizedPath(locale, "/plans/membership")} className={styles.resultCard}>
              <strong>Membership</strong><span>Paths, resources and standard support.</span>
            </Link>
            <Link href={localizedPath(locale, "/plans/vip")} className={styles.resultCard}>
              <strong>VIP</strong><span>Personal guidance around important decisions.</span>
            </Link>
            <Link href={localizedPath(locale, "/services")} className={styles.resultCard}>
              <strong>Services</strong><span>Start with a smaller, clearly scoped request.</span>
            </Link>
            <Link href={localizedPath(locale, "/contact")} className={styles.resultCard}>
              <strong>Contact</strong><span>Ask which option fits your situation.</span>
            </Link>
          </div>
        ) : (
          <div className={styles.actions}>
            <Link className={styles.primaryButton} href={localizedPath(locale, "/contact")}>Contact FiveMCoach</Link>
            {DISCORD_URL ? (
              <a className={styles.secondaryButton} href={DISCORD_URL} target="_blank" rel="noreferrer">Discord Community</a>
            ) : null}
          </div>
        )}

        <Link href={localizedPath(locale, "/")} className={styles.textLink} style={{ marginTop: 24 }}>
          <ArrowLeft aria-hidden="true" />
          Back to FiveMCoach
        </Link>
      </section>
    </main>
  );
}

export default function ApplyPage() {
  const locale = useLocale();
  const searchParams = useSearchParams();
  const requestedServices = searchParams.get("services")?.trim() || searchParams.get("service")?.trim() || "";
  const serviceSlugs = serviceBundleSlugs(requestedServices);
  const serviceSlug = serviceSlugs.length ? serviceSlugs.join(",") : null;
  const selectedService = serviceSlug ? applicationService(serviceSlug) : null;
  const isCoaching = selectedService?.applicationKind === "coaching";
  const isService = Boolean(requestedServices);
  const bundleEstimate = selectedService
    ? `€${(selectedService.minimumBudgetMinor / 100).toLocaleString("en", {
        minimumFractionDigits: selectedService.minimumBudgetMinor % 100 ? 2 : 0,
      })}`
    : null;
  const [state, setState] = useState<SubmissionState>("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [outcome, setOutcome] = useState<QualificationStatus | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const value = (name: string) => String(data.get(name) ?? "").trim();

    setState("submitting");
    setErrorMessage("");

    try {
      const response = await fetch(
        isCoaching
          ? "/api/coaching/apply"
          : isService
            ? "/api/services/apply"
            : "/api/enterprise/apply",
        {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: value("name"),
          email: value("email"),
          phone: value("phone"),
          discordUsername: value("discordUsername"),
          goals: value("goals"),
          scope: value("scope"),
          serviceSlug,
          projectStage: value("projectStage"),
          teamSize: value("teamSize"),
          projectDescription: value("projectDescription"),
          budgetRange: value("budgetRange"),
          startWindow: value("startWindow"),
          preferredContact: value("preferredContact"),
          contactConsent: data.get("contactConsent") === "on",
          marketingConsent: data.get("marketingConsent") === "on",
          companyWebsite: value("companyWebsite"),
        }),
        },
      );

      const result = (await response.json()) as {
        error?: string;
        status?: QualificationStatus;
      };
      if (!response.ok || !result.status) {
        throw new Error(result.error || "The application could not be submitted.");
      }

      setOutcome(result.status);
      if (isService) {
        trackMarketingEvent("lead_submit", {
          form: isCoaching ? "coaching_application" : "service_application",
          source: "services-application",
          current_path: window.location.pathname,
        });
      } else {
        trackMarketingEvent("enterprise_apply", {
          qualification_status: result.status,
          source: "enterprise-application",
          current_path: window.location.pathname,
        });
      }
      form.reset();
    } catch (error) {
      setState("error");
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "The application could not be submitted. Please try again.",
      );
    }
  }

  if (outcome) return <ResultScreen status={outcome} serviceSlug={serviceSlug} />;

  return (
    <main id="main-content" className={styles.page}>
      <div className={styles.layout}>
        <section className={styles.intro} aria-labelledby="apply-title">
          <Link href={localizedPath(locale, isService ? "/services" : "/plans/enterprise")} className={styles.backLink}>
            <ArrowLeft aria-hidden="true" />
            Back to {isService ? "Services" : "Enterprise"}
          </Link>
          <p className={styles.eyebrow}>{isService ? "Service inquiry" : "Enterprise project inquiry"}</p>
          <h1 id="apply-title" className={styles.title}>
            Tell us what you need <span className={styles.highlight}>{isService ? "solved." : "built."}</span>
          </h1>
          <p className={styles.lede}>
            {isService
              ? serviceSlugs.length > 1
                ? `You selected ${serviceSlugs.length} services for one project. Review the bundle, then share the context so we can confirm one coherent scope.`
                : `You selected ${serviceBundleLabel(serviceSlug ?? "service")}. Share the project context, budget and intended start date so we can confirm the right next step.`
              : "Share the real scope, budget and intended start date. The form checks the initial fit, then gives you the clearest next step."}
          </p>
          <ol className={styles.expectations} aria-label="What happens next">
            <li><span aria-hidden="true">01</span>Describe the objective and the work already in place.</li>
            <li><span aria-hidden="true">02</span>The server validates the budget against the requested scope.</li>
            <li><span aria-hidden="true">03</span>Receive a call option, manual review, or a more suitable path.</li>
          </ol>
        </section>

        <section className={styles.card} aria-labelledby="application-form-title">
          <div className={styles.cardHeader}>
            <div>
              <h2 id="application-form-title">{isService ? "Project checkout" : "Project qualification"}</h2>
              <p className={styles.requiredNote}>Fields marked * are required</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className={styles.form}>
            <div className={styles.honeypot} aria-hidden="true">
              <label htmlFor="enterprise-company-website">Company website</label>
              <input id="enterprise-company-website" name="companyWebsite" tabIndex={-1} autoComplete="off" />
            </div>

            <div className={styles.twoColumnFields}>
              <div className={styles.field}>
                <label htmlFor="enterprise-name">Name *</label>
                <input id="enterprise-name" name="name" autoComplete="name" maxLength={120} required />
              </div>
              <div className={styles.field}>
                <label htmlFor="enterprise-email">Email *</label>
                <input id="enterprise-email" name="email" type="email" autoComplete="email" inputMode="email" required />
              </div>
              <div className={styles.field}>
                <label htmlFor="enterprise-discord">Discord username</label>
                <input id="enterprise-discord" name="discordUsername" autoComplete="off" maxLength={100} />
              </div>
              <div className={styles.field}>
                <label htmlFor="enterprise-phone">Phone</label>
                <input id="enterprise-phone" name="phone" type="tel" autoComplete="tel" inputMode="tel" maxLength={40} />
              </div>
            </div>

            <div className={styles.field}>
              <label htmlFor="enterprise-goal">Primary objective *</label>
              <input id="enterprise-goal" name="goals" maxLength={2000} required placeholder="What needs to be true when this project is complete?" />
            </div>

            {isService ? (
              <div className={styles.field}>
                <label>{serviceSlugs.length > 1 ? "Project cart" : "Selected service"}</label>
                <div className={styles.serviceBundle}>
                  {serviceSlugs.length ? (
                    <ul className={styles.serviceBundleList}>
                      {serviceSlugs.map((slug) => <li key={slug}>{serviceLabel(slug)}</li>)}
                    </ul>
                  ) : (
                    <p className={styles.hint}>The selected service is not available. Return to Services and choose again.</p>
                  )}
                  {bundleEstimate ? (
                    <p className={styles.serviceBundleTotal}>Starting estimate: {bundleEstimate}</p>
                  ) : null}
                  <p className={styles.hint}>No payment is taken now. Deliverables, timing and the final price are confirmed in writing first.</p>
                </div>
              </div>
            ) : (
              <div className={styles.field}>
                <label htmlFor="enterprise-scope">Scope *</label>
                <select id="enterprise-scope" name="scope" defaultValue="" required>
                  {SCOPE_OPTIONS.map(([value, label]) => <option key={value || "empty"} value={value} disabled={!value}>{label}</option>)}
                </select>
                <p className={styles.hint}>Multiple workstreams use the full custom server threshold.</p>
              </div>
            )}

            <div className={styles.twoColumnFields}>
              <div className={styles.field}>
                <label htmlFor="enterprise-stage">Project stage *</label>
                <select id="enterprise-stage" name="projectStage" defaultValue="" required>
                  <option value="" disabled>Select a stage</option>
                  <option value="researching">Researching options</option>
                  <option value="planning">Planning and scoping</option>
                  <option value="in_progress">Already in development</option>
                  <option value="live">Live and needs improvement</option>
                </select>
              </div>
              <div className={styles.field}>
                <label htmlFor="enterprise-team">Team size *</label>
                <select id="enterprise-team" name="teamSize" defaultValue="" required>
                  <option value="" disabled>Select team size</option>
                  <option value="solo">Solo</option>
                  <option value="2_5">2–5 people</option>
                  <option value="6_10">6–10 people</option>
                  <option value="10_plus">More than 10</option>
                </select>
              </div>
              <div className={styles.field}>
                <label htmlFor="enterprise-budget">Budget range *</label>
                <select id="enterprise-budget" name="budgetRange" defaultValue="" required>
                  {BUDGET_OPTIONS.map(([value, label]) => <option key={value || "empty"} value={value} disabled={!value}>{label}</option>)}
                </select>
              </div>
              <div className={styles.field}>
                <label htmlFor="enterprise-start">Intended start *</label>
                <select id="enterprise-start" name="startWindow" defaultValue="" required>
                  <option value="" disabled>Select a start window</option>
                  <option value="within_30_days">Within 30 days</option>
                  <option value="one_to_three_months">1–3 months</option>
                  <option value="three_plus_months">More than 3 months</option>
                  <option value="flexible">Flexible or no fixed date</option>
                  <option value="researching">Researching only</option>
                </select>
              </div>
            </div>

            <div className={styles.field}>
              <label htmlFor="enterprise-description">Project description *</label>
              <textarea id="enterprise-description" name="projectDescription" rows={6} maxLength={4000} required placeholder="Current stack, blockers, expected deliverables and anything already attempted." />
            </div>

            <fieldset className={styles.choiceGroup}>
              <legend>Preferred contact method *</legend>
              <label className={styles.choiceRow}><input type="radio" name="preferredContact" value="email" defaultChecked /> Email</label>
              <label className={styles.choiceRow}><input type="radio" name="preferredContact" value="discord" /> Discord</label>
            </fieldset>

            <div className={styles.consentGroup}>
              <label className={styles.checkboxRow}>
                <input type="checkbox" name="contactConsent" required />
                <span>I agree to be contacted about this project request. *</span>
              </label>
              <label className={styles.checkboxRow}>
                <input type="checkbox" name="marketingConsent" />
                <span>I also want optional FiveMCoach product and learning updates.</span>
              </label>
            </div>

            {state === "error" ? <div className={styles.error} role="alert"><p>{errorMessage}</p></div> : null}

            <button type="submit" disabled={state === "submitting" || (isService && !selectedService)} className={styles.primaryButton}>
              {state === "submitting" ? <><span className={styles.spinner} aria-hidden="true" />Checking fit…</> : <><Send aria-hidden="true" />{isService ? "Submit checkout request" : "Check Enterprise fit"}</>}
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
