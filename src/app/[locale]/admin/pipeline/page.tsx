export const dynamic = "force-dynamic";

import { revalidatePath } from "next/cache";
import { Mail, StickyNote, UserCheck } from "lucide-react";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";
import PipelineBoard from "./PipelineBoard";
import CrmTabs from "./CrmTabs";
import LeadDeleteButton from "./LeadDeleteButton";
import LeadRecordEditor from "./LeadRecordEditor";
import LeadDrawerShell from "./LeadDrawerShell";
import { DrawerActions, DrawerBody, SectionLabel, StageBar } from "../_ui/CrmDrawer";
import type { Tone } from "../_ui/cells";

// Leads pipeline (CommandOS pattern, rebuilt natively): five stage columns,
// click a card to open the record drawer (URL-driven, ?lead=id) with fields,
// quick actions, and a notes timeline. All mutations are server actions.

const STAGES = [
  { id: "new", label: "New" },
  { id: "contacted", label: "Contacted" },
  { id: "qualified", label: "Qualified" },
  { id: "won", label: "Won" },
  { id: "lost", label: "Lost" },
] as const;

const STAGE_IDS = new Set<string>(STAGES.map((s) => s.id));
const STAGE_INDEX = new Map<string, number>(STAGES.map((s, i) => [s.id, i]));
const STAGE_TONE: Record<string, Tone> = {
  new: "default",
  contacted: "accent",
  qualified: "warn",
  won: "ok",
  lost: "crit",
};

// Coarse member-status probability hint for the facts grid; mirrors the
// pipeline's order without inventing a numeric model.
const STAGE_PROBABILITY: Record<string, string> = {
  new: "20%",
  contacted: "40%",
  qualified: "65%",
  won: "100%",
  lost: "0%",
};

function leadInitials(name: string | null, email: string): string {
  const base = (name?.trim() || email.split("@")[0] || "").trim();
  if (!base) return "?";
  const parts = base.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return base.slice(0, 2).toUpperCase();
}

const timeFmt = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });

// metaJson is a free-form string column; show it only when it actually holds
// keys, not just because it differs from the literal "{}" (whitespace variants
// like "{ }" would otherwise slip through a raw string compare).
function hasMetaContent(json: string): boolean {
  try {
    return Object.keys(JSON.parse(json)).length > 0;
  } catch {
    return false;
  }
}

async function setStage(formData: FormData) {
  "use server";
  const session = await requireAdmin();
  if (!session) return;
  const id = String(formData.get("id") ?? "");
  const stage = String(formData.get("stage") ?? "");
  if (!id || !STAGE_IDS.has(stage)) return;
  // Guard a vanished lead (deleted by another admin or the undo timer) the
  // same way deleteLead does — a stale drawer submit must not throw a 500.
  await db.lead.update({ where: { id }, data: { stage } }).catch(() => null);
  revalidatePath("/admin/pipeline");
}

async function assignToMe(formData: FormData) {
  "use server";
  const session = await requireAdmin();
  if (!session) return;
  const id = String(formData.get("id") ?? "");
  const unassign = formData.get("unassign") === "1";
  if (!id) return;
  await db.lead
    .update({
      where: { id },
      data: { assignedToId: unassign ? null : session.user.id },
    })
    .catch(() => null);
  revalidatePath("/admin/pipeline");
}

async function addNote(formData: FormData) {
  "use server";
  const session = await requireAdmin();
  if (!session) return;
  const leadId = String(formData.get("leadId") ?? "");
  const body = String(formData.get("body") ?? "").trim().slice(0, 4000);
  if (!leadId || !body) return;
  // FK violation if the lead was deleted under us — swallow like deleteLead;
  // revalidate refreshes the drawer and the note simply won't appear.
  await db.leadNote.create({ data: { leadId, authorId: session.user.id, body } }).catch(() => null);
  revalidatePath("/admin/pipeline");
}

interface PageProps {
  searchParams: Promise<{ lead?: string }>;
}

export default async function PipelinePage({ searchParams }: PageProps) {
  const { lead: openLeadId } = await searchParams;

  const [leads, admins] = await Promise.all([
    db.lead.findMany({
      orderBy: { createdAt: "desc" },
      take: 400,
      select: {
        id: true, email: true, name: true, source: true, stage: true,
        assignedToId: true, convertedToUser: true, createdAt: true,
      },
    }),
    db.user.findMany({
      where: { role: "admin" },
      select: { id: true, displayName: true, email: true },
    }),
  ]);

  const adminName = (id: string | null) => {
    if (!id) return null;
    const a = admins.find((x) => x.id === id);
    return a?.displayName ?? a?.email ?? "admin";
  };

  const openLead = openLeadId
    ? await db.lead.findUnique({
        where: { id: openLeadId },
        include: { notes: { orderBy: { createdAt: "desc" }, take: 50 } },
      })
    : null;

  return (
    <div className="space-y-6">
      <CrmTabs active="board" />

      {/* Board */}
      <PipelineBoard
        openLeadId={openLeadId}
        admins={admins.map((a) => ({ id: a.id, label: a.displayName ?? a.email ?? "admin" }))}
        leads={leads.map((l) => ({
          id: l.id,
          email: l.email,
          name: l.name,
          source: l.source,
          stage: STAGE_IDS.has(l.stage) ? l.stage : "new",
          assignedToId: l.assignedToId,
          convertedToUser: l.convertedToUser,
          createdAt: l.createdAt.toISOString(),
        }))}
      />

      {/* Record drawer (URL-driven, ?lead=id) */}
      {openLead && (() => {
        const stage = STAGE_IDS.has(openLead.stage) ? openLead.stage : "new";
        return (
          <LeadDrawerShell
            initials={leadInitials(openLead.name, openLead.email)}
            eyebrow="Lead"
            name={openLead.name || openLead.email}
            meta={openLead.name ? openLead.email : openLead.source}
            status={{ label: STAGES.find((s) => s.id === stage)!.label, tone: STAGE_TONE[stage] }}
          >
            <DrawerActions>
              <form action={assignToMe}>
                <input type="hidden" name="id" value={openLead.id} />
                {openLead.assignedToId && <input type="hidden" name="unassign" value="1" />}
                <button type="submit" className="cos-btn primary">
                  <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  {openLead.assignedToId ? `Unassign (${adminName(openLead.assignedToId)})` : "Assign to me"}
                </button>
              </form>
              <a href={`mailto:${openLead.email}`} className="cos-btn">
                <Mail className="h-3.5 w-3.5" aria-hidden="true" /> Email
              </a>
              <LeadDeleteButton leadId={openLead.id} />
            </DrawerActions>

            <DrawerBody>
              {/* Pipeline stage */}
              <SectionLabel>Pipeline stage</SectionLabel>
              <StageBar count={STAGES.length} activeIndex={STAGE_INDEX.get(stage) ?? 0} />
              <form action={setStage} className="mt-3 flex items-center gap-2">
                <input type="hidden" name="id" value={openLead.id} />
                <label htmlFor="lead-stage" className="sr-only">Stage</label>
                <select
                  id="lead-stage"
                  name="stage"
                  defaultValue={stage}
                  className="crmx-inp flex-1"
                >
                  {STAGES.map((s) => (
                    <option key={s.id} value={s.id}>{s.label}</option>
                  ))}
                </select>
                <button type="submit" className="cos-btn primary">Save</button>
              </form>

              {/* Facts */}
              <SectionLabel>Details</SectionLabel>
              <div className="crmx-facts">
                <div className="crmx-fact">
                  <div className="lbl">Source</div>
                  <div className="val">{openLead.source}</div>
                </div>
                <div className="crmx-fact">
                  <div className="lbl">Article</div>
                  <div className="val">{openLead.articleSlug || "—"}</div>
                </div>
                <div className="crmx-fact">
                  <div className="lbl">Captured</div>
                  <div className="val">{timeFmt.format(openLead.createdAt)}</div>
                </div>
                <div className="crmx-fact">
                  <div className="lbl">Member status</div>
                  <div className="val">{openLead.convertedToUser ? "Converted" : "Not yet"}</div>
                </div>
                <div className="crmx-fact">
                  <div className="lbl">Assignee</div>
                  <div className="val">{adminName(openLead.assignedToId) ?? "Unassigned"}</div>
                </div>
                <div className="crmx-fact">
                  <div className="lbl">Probability</div>
                  <div className="val">{STAGE_PROBABILITY[stage] ?? "—"}</div>
                </div>
              </div>

              {hasMetaContent(openLead.metaJson) && (
                <p className="break-all rounded-md bg-muted p-2.5 font-mono text-[10px] tabular-nums text-muted-foreground" style={{ marginTop: 12 }}>
                  {openLead.metaJson}
                </p>
              )}

              {/* Editable contact fields + notes timeline (client) */}
              <LeadRecordEditor
                lead={{
                  id: openLead.id,
                  email: openLead.email,
                  name: openLead.name,
                  phone: openLead.phone,
                  discordUsername: openLead.discordUsername,
                  message: openLead.message,
                }}
                notes={openLead.notes.map((n) => ({
                  id: n.id,
                  body: n.body,
                  authorLabel: adminName(n.authorId) ?? "admin",
                  at: timeFmt.format(n.createdAt),
                }))}
              />

              {/* Add note */}
              <SectionLabel>Add note</SectionLabel>
              <form action={addNote} className="flex gap-2">
                <input type="hidden" name="leadId" value={openLead.id} />
                <label htmlFor="note-body" className="sr-only">Add a note</label>
                <input
                  id="note-body"
                  name="body"
                  required
                  maxLength={4000}
                  placeholder="Add a note..."
                  className="crmx-inp flex-1"
                />
                <button type="submit" className="cos-btn">
                  <StickyNote className="h-3.5 w-3.5" aria-hidden="true" /> Add
                </button>
              </form>
            </DrawerBody>
          </LeadDrawerShell>
        );
      })()}
    </div>
  );
}

