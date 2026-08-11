"use client";

// Safe delete: arming starts a visible 6s countdown with Undo; the lead is
// only removed from the database when the window expires. Undo costs nothing
// because nothing has been deleted yet.

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2, Undo2 } from "lucide-react";
import { deleteLead } from "./actions";

const UNDO_SECONDS = 6;

export default function LeadDeleteButton({ leadId }: { leadId: string }) {
  const router = useRouter();
  const [armed, setArmed] = useState(false);
  const [left, setLeft] = useState(UNDO_SECONDS);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!armed) return;
    setLeft(UNDO_SECONDS);
    timer.current = setInterval(() => setLeft((v) => v - 1), 1000);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [armed]);

  useEffect(() => {
    if (!armed || left > 0) return;
    if (timer.current) clearInterval(timer.current);
    void deleteLead(leadId).then((res) => {
      if (!res.ok) {
        setArmed(false);
        setError(res.error ?? "Delete failed.");
        return;
      }
      router.push("/admin/pipeline");
      router.refresh();
    });
  }, [armed, left, leadId, router]);

  if (armed) {
    return (
      <button
        type="button"
        className="cos-btn"
        onClick={() => {
          if (timer.current) clearInterval(timer.current);
          setArmed(false);
        }}
      >
        <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
        Undo · deleting in {Math.max(left, 0)}s
      </button>
    );
  }

  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" className="cos-btn danger" onClick={() => setArmed(true)}>
        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Delete
      </button>
      {error && <span className="text-xs text-destructive" role="alert">{error}</span>}
    </span>
  );
}

