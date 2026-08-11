"use client";

import { useCallback, useState } from "react";

export function TestimonialForm() {
  const [biggestWin, setBiggestWin] = useState("");
  const [previousStruggle, setPreviousStruggle] = useState("");
  const [wouldRecommend, setWouldRecommend] = useState<boolean | null>(null);
  const [canFeature, setCanFeature] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setError(null);

      if (!biggestWin.trim()) {
        setError("Please share your biggest win.");
        return;
      }

      if (wouldRecommend === null) {
        setError("Please indicate if you would recommend FiveM Coach by Quasar.");
        return;
      }

      setSubmitting(true);
      try {
        const res = await fetch("/api/user/testimonial", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            biggestWin: biggestWin.trim(),
            previousStruggle: previousStruggle.trim() || null,
            wouldRecommend,
            canFeature,
          }),
        });

        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error ?? "Failed to submit");
        }

        setSubmitted(true);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to submit testimonial.",
        );
      } finally {
        setSubmitting(false);
      }
    },
    [biggestWin, previousStruggle, wouldRecommend, canFeature],
  );

  if (submitted) {
    return (
      <div className="rounded-xl border border-border bg-card p-6">
        <div className="rounded-lg bg-success/10 px-4 py-3 text-center text-sm font-medium text-success">
          Thanks for sharing! Your testimonial will appear after review.
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-border bg-card p-6"
    >
      <h2 className="font-display text-lg font-semibold text-foreground">
        Share Your Win
      </h2>

      <div className="mt-5 space-y-4">
        {/* Biggest win */}
        <div>
          <label
            htmlFor="biggest-win"
            className="block text-xs font-medium text-muted-foreground mb-1.5"
          >
            What was your biggest win since joining?{" "}
            <span className="text-destructive">*</span>
          </label>
          <textarea
            id="biggest-win"
            value={biggestWin}
            onChange={(e) => setBiggestWin(e.target.value)}
            placeholder="e.g., Launched my server in 10 days..."
            rows={3}
            required
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-1 resize-none"
          />
        </div>

        {/* Previous struggle */}
        <div>
          <label
            htmlFor="previous-struggle"
            className="block text-xs font-medium text-muted-foreground mb-1.5"
          >
            What were you struggling with before?{" "}
            <span className="text-xs text-muted-foreground/60">(optional)</span>
          </label>
          <textarea
            id="previous-struggle"
            value={previousStruggle}
            onChange={(e) => setPreviousStruggle(e.target.value)}
            placeholder="e.g., Couldn't figure out how to set up a server..."
            rows={2}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-1 resize-none"
          />
        </div>

        {/* Would recommend */}
        <div>
          <p className="block text-xs font-medium text-muted-foreground mb-1.5">
            Would you recommend FiveM Coach by Quasar?{" "}
            <span className="text-destructive">*</span>
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setWouldRecommend(true)}
              className={`rounded-lg border px-4 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                wouldRecommend === true
                  ? "border-accent bg-accent/5 text-foreground"
                  : "border-border text-muted-foreground hover:border-accent hover:text-foreground"
              }`}
            >
              Yes
            </button>
            <button
              type="button"
              onClick={() => setWouldRecommend(false)}
              className={`rounded-lg border px-4 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                wouldRecommend === false
                  ? "border-accent bg-accent/5 text-foreground"
                  : "border-border text-muted-foreground hover:border-accent hover:text-foreground"
              }`}
            >
              No
            </button>
          </div>
        </div>

        {/* Can feature */}
        <div className="flex items-start gap-2.5">
          <input
            id="can-feature"
            type="checkbox"
            checked={canFeature}
            onChange={(e) => setCanFeature(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-border text-accent accent-accent focus:ring-2 focus:ring-ring focus:ring-offset-1"
          />
          <label
            htmlFor="can-feature"
            className="text-sm text-muted-foreground leading-snug"
          >
            I give permission for my testimonial to be featured on the site
          </label>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="mt-4 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3">
          <p className="text-sm text-destructive">{error}</p>
        </div>
      )}

      {/* Submit */}
      <button
        type="submit"
        disabled={submitting}
        className="mt-5 rounded-lg bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {submitting ? "Submitting..." : "Submit Testimonial"}
      </button>
    </form>
  );
}

