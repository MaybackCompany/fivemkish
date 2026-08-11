"use client";

import { useState } from "react";
import { Send, CheckCircle, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useLocale } from "next-intl";
import { localizedPath } from "@/lib/member-navigation";

interface FormData {
  name: string;
  email: string;
  discordUsername: string;
  projectDescription: string;
  timeline: string;
  budgetRange: string;
}

const BUDGET_OPTIONS = [
  { value: "", label: "Select a range" },
  { value: "$1k-3k", label: "$1,000 - $3,000" },
  { value: "$3k-5k", label: "$3,000 - $5,000" },
  { value: "$5k-10k", label: "$5,000 - $10,000" },
  { value: "$10k+", label: "$10,000+" },
];

export default function ApplyPage() {
  const locale = useLocale();
  const [form, setForm] = useState<FormData>({
    name: "",
    email: "",
    discordUsername: "",
    projectDescription: "",
    timeline: "",
    budgetRange: "",
  });
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");

  function updateField(field: keyof FormData, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name || !form.email || !form.projectDescription) return;

    setStatus("submitting");
    setErrorMessage("");

    try {
      const res = await fetch("/api/enterprise/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Something went wrong");
      }

      setStatus("success");
    } catch (err) {
      setStatus("error");
      setErrorMessage(err instanceof Error ? err.message : "Failed to submit application");
    }
  }

  if (status === "success") {
    return (
      <div className="min-h-screen">
        <main className="mx-auto max-w-lg px-6 py-20 text-center">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-success/10">
            <CheckCircle className="h-8 w-8 text-success" />
          </div>
          <h1 className="text-2xl font-bold font-display">Application received</h1>
          <p className="mt-3 text-muted-foreground">
            Kishi reviews every application personally. You&apos;ll hear back within 48 hours.
          </p>
          <Link
            href={localizedPath(locale, "/")}
            className="mt-8 inline-flex items-center gap-2 text-sm font-medium text-accent hover:text-accent-hover transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to FiveM Coach by Quasar
          </Link>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <main className="mx-auto max-w-lg px-6 py-16">
        <Link
          href={localizedPath(locale, "/")}
          className="mb-8 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>

        <h1 className="text-2xl font-bold font-display">Enterprise Application</h1>
        <p className="mt-2 text-muted-foreground">
          Need custom development, done-for-you services, or dedicated support?
          Tell us about your project and we&apos;ll build a custom plan.
        </p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-foreground mb-1.5">
              Name <span className="text-destructive">*</span>
            </label>
            <input
              id="name"
              type="text"
              required
              value={form.name}
              onChange={(e) => updateField("name", e.target.value)}
              className="w-full rounded-lg border border-input bg-card px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-2 focus:outline-offset-1 focus:outline-ring"
              placeholder="Your name"
            />
          </div>

          <div>
            <label htmlFor="email" className="block text-sm font-medium text-foreground mb-1.5">
              Email <span className="text-destructive">*</span>
            </label>
            <input
              id="email"
              type="email"
              required
              value={form.email}
              onChange={(e) => updateField("email", e.target.value)}
              className="w-full rounded-lg border border-input bg-card px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-2 focus:outline-offset-1 focus:outline-ring"
              placeholder="you@example.com"
            />
          </div>

          <div>
            <label htmlFor="discord" className="block text-sm font-medium text-foreground mb-1.5">
              Discord username
            </label>
            <input
              id="discord"
              type="text"
              value={form.discordUsername}
              onChange={(e) => updateField("discordUsername", e.target.value)}
              className="w-full rounded-lg border border-input bg-card px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-2 focus:outline-offset-1 focus:outline-ring"
              placeholder="username"
            />
          </div>

          <div>
            <label htmlFor="project" className="block text-sm font-medium text-foreground mb-1.5">
              What do you need built? <span className="text-destructive">*</span>
            </label>
            <textarea
              id="project"
              required
              rows={4}
              value={form.projectDescription}
              onChange={(e) => updateField("projectDescription", e.target.value)}
              className="w-full rounded-lg border border-input bg-card px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-2 focus:outline-offset-1 focus:outline-ring resize-y"
              placeholder="Describe your project, goals, and any specific requirements..."
            />
          </div>

          <div>
            <label htmlFor="timeline" className="block text-sm font-medium text-foreground mb-1.5">
              Timeline
            </label>
            <input
              id="timeline"
              type="text"
              value={form.timeline}
              onChange={(e) => updateField("timeline", e.target.value)}
              className="w-full rounded-lg border border-input bg-card px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-2 focus:outline-offset-1 focus:outline-ring"
              placeholder="e.g., 2 weeks, 1 month, flexible"
            />
          </div>

          <div>
            <label htmlFor="budget" className="block text-sm font-medium text-foreground mb-1.5">
              Budget range
            </label>
            <select
              id="budget"
              value={form.budgetRange}
              onChange={(e) => updateField("budgetRange", e.target.value)}
              className="w-full rounded-lg border border-input bg-card px-3.5 py-2.5 text-sm text-foreground focus:outline-2 focus:outline-offset-1 focus:outline-ring"
            >
              {BUDGET_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {status === "error" && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3">
              <p className="text-sm text-destructive">{errorMessage}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={status === "submitting"}
            className="w-full flex items-center justify-center gap-2 rounded-lg bg-accent px-5 py-3 text-sm font-semibold text-accent-foreground hover:bg-accent-hover transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {status === "submitting" ? (
              <>
                <div className="h-4 w-4 motion-safe:animate-spin rounded-full border-2 border-accent-foreground/30 border-t-accent-foreground" />
                Submitting...
              </>
            ) : (
              <>
                <Send className="h-4 w-4" />
                Submit Application
              </>
            )}
          </button>
        </form>
      </main>
    </div>
  );
}

