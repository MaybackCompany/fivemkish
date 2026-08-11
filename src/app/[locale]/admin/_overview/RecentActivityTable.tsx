import { formatRelativeTime } from "@/lib/relative-time";
import type { ActivityRow } from "./recent-activity";

/**
 * Prototype "Recent member activity" os-table: Member / Event / Plan / When.
 * Server component — rows are already merged + sorted upstream. Renders nothing
 * when the feed is empty so the section never shows a hollow shell.
 */
export function RecentActivityTable({ rows }: { rows: ActivityRow[] }) {
  if (rows.length === 0) return null;

  return (
    <section className="cos-panel mt-4 overflow-hidden">
      <div className="cos-panel-head">Recent member activity</div>
      <div className="overflow-x-auto">
        <table className="cos-table">
          <thead>
            <tr>
              <th scope="col">Member</th>
              <th scope="col">Event</th>
              <th scope="col">Plan</th>
              <th scope="col">When</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>{row.member}</td>
                <td className="ev">{row.event}</td>
                <td>
                  {row.plan ? (
                    <span className="cos-plan-tag">{row.plan}</span>
                  ) : (
                    <span className="t2">—</span>
                  )}
                </td>
                <td className="when">{formatRelativeTime(row.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

