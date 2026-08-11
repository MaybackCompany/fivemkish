"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import type { ReactNode } from "react";
import { Calendar, Upload, X, Plus } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { LoadingState } from "@/components/ui/LoadingState";
import { PageHeader } from "../_ui/ui";
import { CrmCards, type CardSpec } from "../_ui/CrmCards";
import { CrmModal, CrmField, CrmInput, CrmSelect, CrmTextarea, Toggle } from "../_ui/CrmModal";

interface EventData {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  startTime: string;
  endTime: string | null;
  duration: number;
  timezone: string;
  isRecurring: boolean;
  rrule: string | null;
  locationType: string;
  locationUrl: string | null;
  locationAddress: string | null;
  platform: string | null;
  thumbnail: string | null;
  published: boolean;
  sendReminder: boolean;
  createdAt: string;
  _count: { rsvps: number };
  createdBy: { id: string; displayName: string; avatar: string | null };
}

interface EventFormState {
  title: string;
  slug: string;
  description: string;
  startTime: string;
  duration: number;
  timezone: string;
  isRecurring: boolean;
  recurrenceFrequency: string;
  recurrenceDays: string[];
  recurrenceEndType: string;
  recurrenceEndCount: number;
  locationType: string;
  platform: string;
  locationUrl: string;
  locationAddress: string;
  thumbnail: string;
  published: boolean;
  sendReminder: boolean;
}

const EMPTY_FORM: EventFormState = {
  title: "",
  slug: "",
  description: "",
  startTime: "",
  duration: 60,
  timezone: "America/New_York",
  isRecurring: false,
  recurrenceFrequency: "weekly",
  recurrenceDays: [],
  recurrenceEndType: "never",
  recurrenceEndCount: 12,
  locationType: "online",
  platform: "zoom",
  locationUrl: "",
  locationAddress: "",
  thumbnail: "",
  published: false,
  sendReminder: true,
};

const TIMEZONES = [
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Anchorage",
  "Pacific/Honolulu",
  "America/Toronto",
  "America/Vancouver",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Amsterdam",
  "Europe/Madrid",
  "Europe/Rome",
  "Europe/Moscow",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Asia/Shanghai",
  "Asia/Seoul",
  "Australia/Sydney",
  "Australia/Melbourne",
  "Pacific/Auckland",
  "UTC",
];

const WEEKDAYS = [
  { value: "MO", label: "Mon" },
  { value: "TU", label: "Tue" },
  { value: "WE", label: "Wed" },
  { value: "TH", label: "Thu" },
  { value: "FR", label: "Fri" },
  { value: "SA", label: "Sat" },
  { value: "SU", label: "Sun" },
];

function generateSlug(title: string) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function buildRRule(form: EventFormState): string | null {
  if (!form.isRecurring) return null;

  let rule = `FREQ=${form.recurrenceFrequency.toUpperCase()}`;

  if (form.recurrenceFrequency === "weekly" && form.recurrenceDays.length > 0) {
    rule += `;BYDAY=${form.recurrenceDays.join(",")}`;
  }

  if (form.recurrenceEndType === "count") {
    rule += `;COUNT=${form.recurrenceEndCount}`;
  }

  return rule;
}

function parseRRule(rrule: string | null): {
  frequency: string;
  days: string[];
  endType: string;
  endCount: number;
} {
  if (!rrule)
    return {
      frequency: "weekly",
      days: [],
      endType: "never",
      endCount: 12,
    };

  const parts = rrule.split(";");
  let frequency = "weekly";
  let days: string[] = [];
  let endType = "never";
  let endCount = 12;

  for (const part of parts) {
    const [key, value] = part.split("=");
    if (key === "FREQ") frequency = value.toLowerCase();
    if (key === "BYDAY") days = value.split(",");
    if (key === "COUNT") {
      endType = "count";
      endCount = parseInt(value, 10);
    }
  }

  return { frequency, days, endType, endCount };
}

function formatDateTime(iso: string, tz?: string): string {
  try {
    const date = new Date(iso);
    return date.toLocaleString("en-US", {
      timeZone: tz || "UTC",
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return new Date(iso).toLocaleString();
  }
}

function toDatetimeLocalValue(iso: string): string {
  const date = new Date(iso);
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function EventsAdminPage() {
  const { toast } = useToast();
  const [events, setEvents] = useState<EventData[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<EventFormState>(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  /** Local blob URL for the modal preview; form.thumbnail is what gets saved. */
  const [thumbPreview, setThumbPreview] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [confirmAction, setConfirmAction] = useState<{ title: string; message: string; onConfirm: () => void } | null>(null);

  const fetchEvents = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/events");
      if (!res.ok) throw new Error("Failed to load events");
      setEvents(await res.json());
      setFetchError(null);
    } catch {
      setFetchError("Failed to load events. Please refresh.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  function updateForm(updates: Partial<EventFormState>) {
    setForm((prev) => ({ ...prev, ...updates }));
  }

  async function uploadFile(file: File): Promise<string | null> {
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch("/api/upload", { method: "POST", body: formData });
    if (res.ok) {
      const data = await res.json();
      return data.url;
    }
    return null;
  }

  async function handleThumbnailUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    // Instant local preview; the server URL is only what gets saved (a broken
    // round-trip must never render a broken thumbnail).
    const local = URL.createObjectURL(file);
    setThumbPreview(local);
    setUploading(true);
    const url = await uploadFile(file);
    if (url) {
      updateForm({ thumbnail: url });
    } else {
      URL.revokeObjectURL(local);
      setThumbPreview("");
    }
    setUploading(false);
  }

  function openCreateForm() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    if (thumbPreview) URL.revokeObjectURL(thumbPreview);
    setThumbPreview("");
    setShowForm(true);
  }

  function openEditForm(event: EventData) {
    const rruleParsed = parseRRule(event.rrule);
    setEditingId(event.id);
    setForm({
      title: event.title,
      slug: event.slug,
      description: event.description || "",
      startTime: toDatetimeLocalValue(event.startTime),
      duration: event.duration,
      timezone: event.timezone,
      isRecurring: event.isRecurring,
      recurrenceFrequency: rruleParsed.frequency,
      recurrenceDays: rruleParsed.days,
      recurrenceEndType: rruleParsed.endType,
      recurrenceEndCount: rruleParsed.endCount,
      locationType: event.locationType,
      platform: event.platform || "zoom",
      locationUrl: event.locationUrl || "",
      locationAddress: event.locationAddress || "",
      thumbnail: event.thumbnail || "",
      published: event.published,
      sendReminder: event.sendReminder,
    });
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
  }

  async function handleSubmit() {
    setSubmitting(true);

    const startDate = new Date(form.startTime);
    const endDate = new Date(startDate.getTime() + form.duration * 60000);

    const payload = {
      title: form.title,
      slug: form.slug || generateSlug(form.title),
      description: form.description || null,
      startTime: startDate.toISOString(),
      endTime: endDate.toISOString(),
      duration: form.duration,
      timezone: form.timezone,
      isRecurring: form.isRecurring,
      rrule: buildRRule(form),
      locationType: form.locationType,
      locationUrl: form.locationUrl || null,
      locationAddress: form.locationAddress || null,
      platform: form.platform || null,
      thumbnail: form.thumbnail || null,
      published: form.published,
      sendReminder: form.sendReminder,
    };

    const url = editingId
      ? `/api/admin/events/${editingId}`
      : "/api/admin/events";
    const method = editingId ? "PUT" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      closeForm();
      setFormError(null);
      fetchEvents();
      toast(editingId ? "Event updated" : "Event created");
    } else {
      const err = await res.json().catch(() => null);
      setFormError(err?.error || "Failed to save event");
    }

    setSubmitting(false);
  }

  async function togglePublished(event: EventData) {
    await fetch(`/api/admin/events/${event.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ published: !event.published }),
    });
    fetchEvents();
    toast(event.published ? "Event unpublished" : "Event published");
  }

  function deleteEvent(id: string) {
    setConfirmAction({
      title: "Delete Event",
      message: "This will permanently delete the event and all its RSVPs. This cannot be undone.",
      onConfirm: async () => {
        await fetch(`/api/admin/events/${id}`, { method: "DELETE" });
        fetchEvents();
        setConfirmAction(null);
        toast("Event deleted");
      },
    });
  }

  if (loading) {
    return <LoadingState label="Loading events..." />;
  }

  if (fetchError) {
    return (
      <div className="cos-empty">
        <p className="text-sm text-destructive">{fetchError}</p>
        <button type="button" className="cos-btn danger" onClick={() => fetchEvents()}>
          Retry
        </button>
      </div>
    );
  }

  const items: CardSpec[] = events.map((event) => {
    const icon: ReactNode = event.thumbnail ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={event.thumbnail}
        alt=""
        width={42}
        height={42}
        style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "inherit" }}
      />
    ) : (
      <Calendar className="h-[18px] w-[18px]" aria-hidden="true" />
    );

    const sub = event.isRecurring
      ? `Recurring · ${event.locationType}`
      : event.locationType.charAt(0).toUpperCase() + event.locationType.slice(1);

    return {
      id: event.id,
      icon,
      title: event.title,
      sub,
      status: event.published
        ? { label: "Published", tone: "ok" as const }
        : { label: "Draft", tone: "default" as const },
      stats: [
        { label: "Attendees", value: String(event._count.rsvps) },
        { label: "Host", value: event.createdBy.displayName },
        { label: "Type", value: event.locationType },
      ],
      meta: `${formatDateTime(event.startTime, event.timezone)} · ${event.timezone.replace(/_/g, " ")}`,
      cta: { label: "Edit", onClick: () => openEditForm(event) },
      footerExtra: (
        <>
          <button type="button" className="cos-btn xs ghost" onClick={() => togglePublished(event)}>
            {event.published ? "Unpublish" : "Publish"}
          </button>
          <button type="button" className="cos-btn xs danger" onClick={() => deleteEvent(event.id)}>
            Delete
          </button>
        </>
      ),
    };
  });

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<Calendar className="h-[18px] w-[18px]" aria-hidden="true" />}
        title="Events"
        sub={`${events.length} ${events.length === 1 ? "event" : "events"}`}
        actions={
          <button type="button" className="cos-btn primary" onClick={openCreateForm}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Event
          </button>
        }
      />

      <CrmCards items={items} empty="No events yet. Create your first event above." />

      {/* Event Form Modal */}
      <CrmModal
        open={showForm}
        wide
        title={editingId ? "Edit event" : "Create event"}
        sub={editingId ? "Update this scheduled event" : "Schedule a new event"}
        onClose={closeForm}
        onSubmit={handleSubmit}
        submitLabel={editingId ? "Update event" : "Create event"}
        submitting={submitting}
        error={formError}
      >
        {/* Thumbnail Upload */}
        <CrmField label="Thumbnail" full>
          <div className="flex items-start gap-4">
            {thumbPreview || form.thumbnail ? (
              <div className="relative w-48 aspect-video rounded-lg overflow-hidden" style={{ border: "1px solid var(--c-border)" }}>
                {/* Plain img: admin-only preview must not depend on the optimizer. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={thumbPreview || form.thumbnail}
                  alt="Thumbnail preview"
                  className="absolute inset-0 h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (thumbPreview) URL.revokeObjectURL(thumbPreview);
                    setThumbPreview("");
                    updateForm({ thumbnail: "" });
                  }}
                  aria-label="Remove thumbnail"
                  className="cos-btn icon xs absolute top-1 right-1"
                  style={{ width: 24, height: 24, borderRadius: 999 }}
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="w-48 aspect-video rounded-lg flex flex-col items-center justify-center cursor-pointer transition-colors"
                style={{ border: "1px dashed var(--c-border)", color: "var(--c-muted)", background: "var(--c-surface-2)" }}
              >
                {uploading ? (
                  <span className="text-xs">Uploading...</span>
                ) : (
                  <>
                    <Upload className="h-6 w-6" aria-hidden="true" />
                    <span className="text-xs mt-1">Upload image</span>
                  </>
                )}
              </button>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handleThumbnailUpload}
              className="hidden"
            />
            <div className="pt-1" style={{ fontSize: 11, color: "var(--c-muted)" }}>
              JPG, PNG, WebP or GIF. Max 5MB.
              <br />
              Recommended: 800x450 (16:9)
            </div>
          </div>
        </CrmField>

        <div className="crmx-modal-grid">
          {/* Title & Slug */}
          <CrmField label="Title" htmlFor="event-title">
            <CrmInput
              id="event-title"
              type="text"
              value={form.title}
              onChange={(e) => {
                const title = e.target.value;
                updateForm({ title, slug: form.slug || generateSlug(title) });
              }}
              required
            />
          </CrmField>
          <CrmField label="Slug" htmlFor="event-slug">
            <CrmInput
              id="event-slug"
              type="text"
              value={form.slug}
              onChange={(e) => updateForm({ slug: e.target.value })}
              placeholder="auto-generated-from-title"
            />
          </CrmField>

          {/* Description */}
          <CrmField label="Description" htmlFor="event-description" full>
            <CrmTextarea
              id="event-description"
              value={form.description}
              onChange={(e) => updateForm({ description: e.target.value })}
              rows={3}
            />
          </CrmField>

          {/* Date/Time, Duration, Timezone */}
          <CrmField label="Start Date & Time" htmlFor="event-start">
            <CrmInput
              id="event-start"
              type="datetime-local"
              value={form.startTime}
              onChange={(e) => updateForm({ startTime: e.target.value })}
              required
            />
          </CrmField>
          <CrmField label="Duration" htmlFor="event-duration">
            <CrmSelect
              id="event-duration"
              value={form.duration}
              onChange={(e) => updateForm({ duration: Number(e.target.value) })}
            >
              <option value={30}>30 minutes</option>
              <option value={45}>45 minutes</option>
              <option value={60}>60 minutes</option>
              <option value={90}>90 minutes</option>
              <option value={120}>120 minutes</option>
            </CrmSelect>
          </CrmField>
          <CrmField label="Timezone" htmlFor="event-timezone" full>
            <CrmSelect
              id="event-timezone"
              value={form.timezone}
              onChange={(e) => updateForm({ timezone: e.target.value })}
            >
              {TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz.replace(/_/g, " ")}
                </option>
              ))}
            </CrmSelect>
          </CrmField>
        </div>

        {/* Recurring */}
        <div className="p-4 rounded-lg" style={{ background: "var(--c-surface-2)", border: "1px solid var(--c-border)" }}>
          <div className="crmx-checkrow" style={{ borderBottom: 0, padding: 0 }}>
            <div className="body">
              <div className="t">Recurring event</div>
              <div className="s">Repeat this event on a schedule.</div>
            </div>
            <Toggle
              on={form.isRecurring}
              onClick={() => updateForm({ isRecurring: !form.isRecurring })}
              label="Recurring event"
            />
          </div>

          {form.isRecurring && (
            <div className="flex flex-col gap-3 mt-3 pl-4" style={{ borderLeft: "2px solid var(--c-accent-soft)" }}>
              <CrmField label="Frequency" htmlFor="event-frequency">
                <CrmSelect
                  id="event-frequency"
                  className="max-w-xs"
                  value={form.recurrenceFrequency}
                  onChange={(e) => updateForm({ recurrenceFrequency: e.target.value })}
                >
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </CrmSelect>
              </CrmField>

              {form.recurrenceFrequency === "weekly" && (
                <CrmField label="Days of Week">
                  <div className="flex flex-wrap gap-2">
                    {WEEKDAYS.map((day) => (
                      <button
                        key={day.value}
                        type="button"
                        onClick={() => {
                          const days = form.recurrenceDays.includes(day.value)
                            ? form.recurrenceDays.filter((d) => d !== day.value)
                            : [...form.recurrenceDays, day.value];
                          updateForm({ recurrenceDays: days });
                        }}
                        className={`cos-chip ${
                          form.recurrenceDays.includes(day.value) ? "selected" : ""
                        }`}
                      >
                        {day.label}
                      </button>
                    ))}
                  </div>
                </CrmField>
              )}

              <CrmField label="Ends">
                <div className="flex items-center gap-3">
                  <CrmSelect
                    value={form.recurrenceEndType}
                    onChange={(e) => updateForm({ recurrenceEndType: e.target.value })}
                  >
                    <option value="never">Never</option>
                    <option value="count">After occurrences</option>
                  </CrmSelect>
                  {form.recurrenceEndType === "count" && (
                    <CrmInput
                      type="number"
                      min={1}
                      max={365}
                      value={form.recurrenceEndCount}
                      onChange={(e) =>
                        updateForm({ recurrenceEndCount: Number(e.target.value) })
                      }
                      style={{ width: 80 }}
                    />
                  )}
                </div>
              </CrmField>
            </div>
          )}
        </div>

        {/* Location */}
        <div className="crmx-modal-grid">
          <CrmField label="Location Type" htmlFor="event-location-type">
            <CrmSelect
              id="event-location-type"
              value={form.locationType}
              onChange={(e) => updateForm({ locationType: e.target.value })}
            >
              <option value="online">Online</option>
              <option value="physical">Physical</option>
              <option value="hybrid">Hybrid</option>
            </CrmSelect>
          </CrmField>
          {(form.locationType === "online" || form.locationType === "hybrid") && (
            <CrmField label="Platform" htmlFor="event-platform">
              <CrmSelect
                id="event-platform"
                value={form.platform}
                onChange={(e) => updateForm({ platform: e.target.value })}
              >
                <option value="zoom">Zoom</option>
                <option value="google_meet">Google Meet</option>
                <option value="discord">Discord</option>
                <option value="custom">Custom</option>
              </CrmSelect>
            </CrmField>
          )}

          {(form.locationType === "online" || form.locationType === "hybrid") && (
            <CrmField label="Meeting URL" htmlFor="event-url" full>
              <CrmInput
                id="event-url"
                type="url"
                value={form.locationUrl}
                onChange={(e) => updateForm({ locationUrl: e.target.value })}
                placeholder="https://zoom.us/j/..."
              />
            </CrmField>
          )}

          {(form.locationType === "physical" || form.locationType === "hybrid") && (
            <CrmField label="Physical Address" htmlFor="event-address" full>
              <CrmInput
                id="event-address"
                type="text"
                value={form.locationAddress}
                onChange={(e) => updateForm({ locationAddress: e.target.value })}
                placeholder="123 Main St, City, State"
              />
            </CrmField>
          )}
        </div>

        {/* Toggles */}
        <div>
          <div className="crmx-checkrow">
            <div className="body">
              <div className="t">Published</div>
              <div className="s">Make this event visible on the public calendar.</div>
            </div>
            <Toggle
              on={form.published}
              onClick={() => updateForm({ published: !form.published })}
              label="Published"
            />
          </div>
          <div className="crmx-checkrow">
            <div className="body">
              <div className="t">Send reminder (24h)</div>
              <div className="s">Email attendees 24 hours before the event starts.</div>
            </div>
            <Toggle
              on={form.sendReminder}
              onClick={() => updateForm({ sendReminder: !form.sendReminder })}
              label="Send reminder (24h)"
            />
          </div>
        </div>
      </CrmModal>

      <ConfirmDialog
        open={!!confirmAction}
        title={confirmAction?.title ?? ""}
        message={confirmAction?.message ?? ""}
        confirmLabel="Delete"
        variant="danger"
        onConfirm={() => confirmAction?.onConfirm()}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}

