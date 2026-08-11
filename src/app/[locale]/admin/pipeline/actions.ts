"use server";

// Pipeline mutations callable from the client board (drag-and-drop +
// add-lead modal). Every action re-checks admin on the server.

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";

const STAGE_IDS = new Set(["new", "contacted", "qualified", "won", "lost"]);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function moveLeadStage(
  id: string,
  stage: string,
): Promise<{ ok: boolean; error?: string }> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Forbidden" };
  if (!id || !STAGE_IDS.has(stage)) return { ok: false, error: "Invalid stage" };
  // Lead may have been deleted between board render and drop; return a
  // structured error so the client reverts the optimistic move (see
  // PipelineBoard onDrop) instead of throwing an unhandled rejection.
  const updated = await db.lead.update({ where: { id }, data: { stage } }).catch(() => null);
  if (!updated) return { ok: false, error: "Lead no longer exists; refresh." };
  revalidatePath("/admin/pipeline");
  return { ok: true };
}

export async function deleteLead(id: string): Promise<{ ok: boolean; error?: string }> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Forbidden" };
  if (!id) return { ok: false, error: "Missing id" };
  // LeadNote rows cascade via the FK; EmailLog keeps its own records.
  await db.lead.delete({ where: { id } }).catch(() => null);
  revalidatePath("/admin/pipeline");
  revalidatePath("/admin/leads");
  return { ok: true };
}

export interface EditLeadInput {
  id: string;
  email: string;
  name: string;
  phone: string;
  discordUsername: string;
  message: string;
}

// Edit a lead's core contact fields after capture. Stage and assignment have
// their own dedicated actions; this covers identity/contact only.
export async function updateLead(
  input: EditLeadInput,
): Promise<{ ok: boolean; error?: string }> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Forbidden" };

  const id = input.id.trim();
  if (!id) return { ok: false, error: "Missing id" };

  const email = input.email.trim().toLowerCase().slice(0, 254);
  if (!EMAIL_RE.test(email)) return { ok: false, error: "Enter a valid email." };

  // Lead.email is not unique, but two rows for the same person defeats the
  // pipeline; block a rename onto an email already held by a different lead.
  const clash = await db.lead.findFirst({
    where: { email, NOT: { id } },
    select: { id: true },
  });
  if (clash) return { ok: false, error: "Another lead already uses this email." };

  const updated = await db.lead
    .update({
      where: { id },
      data: {
        email,
        name: input.name.trim().slice(0, 120) || null,
        phone: input.phone.trim().slice(0, 40) || null,
        discordUsername: input.discordUsername.trim().slice(0, 80) || null,
        message: input.message.trim().slice(0, 4000) || null,
      },
    })
    .catch(() => null);
  if (!updated) return { ok: false, error: "Lead no longer exists; refresh." };

  revalidatePath("/admin/pipeline");
  revalidatePath("/admin/leads");
  return { ok: true };
}

// Edit the body of an existing note. Any admin may edit any note (the team is
// trusted and small); authorship is preserved.
export async function updateLeadNote(
  noteId: string,
  body: string,
): Promise<{ ok: boolean; error?: string }> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Forbidden" };
  const id = noteId.trim();
  const text = body.trim().slice(0, 4000);
  if (!id) return { ok: false, error: "Missing note id" };
  if (!text) return { ok: false, error: "Note cannot be empty." };

  const updated = await db.leadNote
    .update({ where: { id }, data: { body: text } })
    .catch(() => null);
  if (!updated) return { ok: false, error: "Note no longer exists; refresh." };

  revalidatePath("/admin/pipeline");
  return { ok: true };
}

export async function deleteLeadNote(
  noteId: string,
): Promise<{ ok: boolean; error?: string }> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Forbidden" };
  const id = noteId.trim();
  if (!id) return { ok: false, error: "Missing note id" };
  await db.leadNote.delete({ where: { id } }).catch(() => null);
  revalidatePath("/admin/pipeline");
  return { ok: true };
}

export interface NewLeadInput {
  email: string;
  name: string;
  phone: string;
  stage: string;
  message: string;
}

export async function createPipelineLead(
  input: NewLeadInput,
): Promise<{ ok: boolean; id?: string; error?: string }> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Forbidden" };

  const email = input.email.trim().toLowerCase().slice(0, 254);
  if (!EMAIL_RE.test(email)) return { ok: false, error: "Enter a valid email." };
  const stage = STAGE_IDS.has(input.stage) ? input.stage : "new";
  const name = input.name.trim().slice(0, 120);
  const phone = input.phone.trim().slice(0, 40);
  const message = input.message.trim().slice(0, 4000);

  const existing = await db.lead.findFirst({ where: { email }, select: { id: true } });
  if (existing) {
    return { ok: false, error: "A lead with this email already exists; search it with Cmd+K." };
  }

  const lead = await db.lead.create({
    data: {
      email,
      name: name || null,
      phone: phone || null,
      message: message || null,
      source: "manual",
      leadMagnet: "",
      stage,
      assignedToId: session.user.id,
    },
  });
  revalidatePath("/admin/pipeline");
  return { ok: true, id: lead.id };
}

