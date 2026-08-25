import type { UserPath } from "@/lib/user-path";

export type AudiencePath =
  | "server_owner"
  | "developer"
  | "tebex_seller"
  | "existing_server";

export const APPROVED_AUDIENCE_PATHS = [
  "server_owner",
  "developer",
  "tebex_seller",
  "existing_server",
] as const satisfies readonly AudiencePath[];

export function isAudiencePath(value: unknown): value is AudiencePath {
  return typeof value === "string" && APPROVED_AUDIENCE_PATHS.includes(value as AudiencePath);
}

export function normalizeAudiencePath(value: unknown): AudiencePath {
  if (isAudiencePath(value)) return value;
  if (value === "entrepreneur") return "tebex_seller";
  return "developer";
}

export function learningPathForAudience(path: AudiencePath): UserPath {
  return path === "server_owner" || path === "existing_server"
    ? "server_owner"
    : "developer";
}

export const AUDIENCE_PATH_LABELS: Record<AudiencePath, string> = {
  server_owner: "Starting a server",
  developer: "Building FiveM resources",
  tebex_seller: "Selling through Tebex",
  existing_server: "Improving an existing server",
};
