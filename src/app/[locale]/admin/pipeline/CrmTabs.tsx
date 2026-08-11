import Link from "next/link";
import { KanbanSquare, Table2 } from "lucide-react";

// One CRM, two views: Board (stages, drag-and-drop) and Table (filters,
// search, full export). Shared header so both routes read as a single tool.

export default function CrmTabs({ active }: { active: "board" | "table" }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold font-display text-foreground">Leads CRM</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          One dataset, two views: move stages on the board, filter and export in the table.
        </p>
      </div>
      <nav className="flex gap-1" aria-label="CRM view">
        <Link
          href="/admin/pipeline"
          className={`cos-btn ${active === "board" ? "selected" : "ghost"}`}
          aria-current={active === "board" ? "page" : undefined}
        >
          <KanbanSquare className="h-3.5 w-3.5" aria-hidden="true" /> Board
        </Link>
        <Link
          href="/admin/leads"
          className={`cos-btn ${active === "table" ? "selected" : "ghost"}`}
          aria-current={active === "table" ? "page" : undefined}
        >
          <Table2 className="h-3.5 w-3.5" aria-hidden="true" /> Table
        </Link>
      </nav>
    </header>
  );
}

