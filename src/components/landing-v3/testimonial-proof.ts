export interface ProofStory {
  quote: string;
  name: string;
  role: string;
  source: "database";
  sourceId: string;
}

interface DatabaseTestimonialRecord {
  id: string;
  biggestWin: string;
  pathType?: string | null;
  displayName: string;
}

function roleForPath(pathType: string | null | undefined): string {
  if (pathType === "server_owner") return "FiveM Server Owner";
  if (pathType === "developer") return "FiveM Developer";
  if (pathType === "entrepreneur") return "FiveM Creator";
  return "FiveMCoach member";
}

function isDatabaseTestimonialRecord(value: unknown): value is DatabaseTestimonialRecord {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.id === "string" &&
    record.id.trim().length > 0 &&
    typeof record.biggestWin === "string" &&
    record.biggestWin.trim().length > 0 &&
    typeof record.displayName === "string" &&
    record.displayName.trim().length > 0 &&
    (record.pathType == null || typeof record.pathType === "string")
  );
}

export function databaseProofStories(payload: unknown): ProofStory[] {
  if (!payload || typeof payload !== "object") return [];
  const testimonials = (payload as Record<string, unknown>).testimonials;
  if (!Array.isArray(testimonials)) return [];

  return testimonials.filter(isDatabaseTestimonialRecord).map((testimonial) => ({
    quote: testimonial.biggestWin.trim(),
    name: testimonial.displayName.trim(),
    role: roleForPath(testimonial.pathType),
    source: "database",
    sourceId: testimonial.id,
  }));
}

export function proofInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toLocaleUpperCase("en"))
    .join("");
}
