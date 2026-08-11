"use client";

import { useId, useState } from "react";

export function PreviewCheckoutCta({ label }: { label: string }) {
  const [explained, setExplained] = useState(false);
  const statusId = useId();

  return (
    <div className="sxo-cta-wrap">
      <span className="sxo-preview-label">Preview only</span>
      <button
        type="button"
        className="sxo-primary-cta"
        aria-describedby={statusId}
        onClick={() => setExplained(true)}
      >
        <span>{label}</span>
      </button>
      <p id={statusId} className="sxo-cta-note" role={explained ? "status" : undefined}>
        {explained
          ? "No checkout opened. After approval, this CTA will use the current live Server X-Ray product and checkout path."
          : "No checkout, form, payment, mutation, or conversion event is connected in this prototype."}
      </p>
    </div>
  );
}

