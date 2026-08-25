import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const calendarRoot = join(process.cwd(), "src/app/[locale]/calendar");
const client = readFileSync(join(calendarRoot, "CalendarClient.tsx"), "utf8");
const page = readFileSync(join(calendarRoot, "page.tsx"), "utf8");
const loader = readFileSync(join(process.cwd(), "src/lib/calendar-events.ts"), "utf8");

describe("member calendar migration", () => {
  it("server-renders the initial ranges without repeating mount requests", () => {
    expect(page).toContain("listCalendarEvents");
    expect(page).not.toContain('GET as getEvents');
    expect(page).not.toContain("NextRequest");
    expect(page).toContain("initialEvents={initialEvents}");
    expect(page).toContain("initialUpcoming={initialUpcoming}");
    expect(client).toContain("useState(initialEvents)");
    expect(client).toContain("useState(initialUpcoming)");
    expect(client).toContain("if (!shouldFetchMonth.current) return;");
    expect(client).not.toMatch(/useEffect\(\(\) => \{\s*fetchUpcoming\(\)/);
  });

  it("keeps only the wired Month and Agenda implementation", () => {
    expect(client).toContain('type ViewMode = "Month" | "Agenda";');
    expect(client).toContain('["Month", "Agenda"]');
    expect(client).not.toContain('"Week"');
    expect(client).not.toContain('"List"');
    expect(
      existsSync(join(process.cwd(), "src/components/calendar/CalendarGrid.tsx")),
    ).toBe(false);
  });

  it("guards event capabilities and truthful interface states", () => {
    expect(loader).toContain("occurrenceId?: string");
    expect(client).toContain("/rsvp");
    expect(client).toContain("reminderEmail");
    expect(client).toContain("reminderDiscord");
    expect(client).toContain("/ical");
    expect(client).toContain("event.locationUrl");
    expect(client).toContain('href="/admin/events"');
    expect(page).toContain("getVipCallQuota");
    expect(page).toContain("initialVipCallQuota={initialVipCallQuota}");
    expect(client).toContain("VipCallBookButton");
    expect(client).not.toMatch(/<CalBookButton\b/);
    expect(client).toContain('role="status"');
    expect(client).toContain('role="alert"');
    expect(client).toContain("No events scheduled for");
    expect(client).toContain("Retry");
  });
});
