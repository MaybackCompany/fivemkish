"use client";

// Client-side CSV export of the currently filtered lead list. The server
// page passes pre-serialized rows (capped) so no extra request is needed.

import { Download } from "lucide-react";

export interface LeadCsvRow {
  email: string;
  name?: string;
  phone?: string;
  message?: string;
  source: string;
  leadMagnet: string;
  articleSlug: string;
  discordUsername: string;
  converted: boolean;
  emailsSent: number;
  createdAt: string;
}

const HEADERS = ["Email", "Name", "Phone", "Message", "Source", "Lead magnet", "Article", "Discord", "Converted", "Emails sent", "Captured"];

function csvEscape(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

export default function LeadsCsvExport({ rows }: { rows: LeadCsvRow[] }) {
  const onExport = () => {
    const lines = [HEADERS.map(csvEscape).join(",")];
    for (const r of rows) {
      lines.push(
        [
          r.email,
          r.name ?? "",
          r.phone ?? "",
          r.message ?? "",
          r.source,
          r.leadMagnet,
          r.articleSlug,
          r.discordUsername,
          r.converted ? "yes" : "no",
          String(r.emailsSent),
          r.createdAt,
        ]
          .map(csvEscape)
          .join(","),
      );
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `leads-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <button
      type="button"
      onClick={onExport}
      disabled={rows.length === 0}
      className="cos-btn"
    >
      <Download className="h-3.5 w-3.5" aria-hidden="true" />
      Export CSV ({rows.length})
    </button>
  );
}

