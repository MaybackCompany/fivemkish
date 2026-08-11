const LOCALE_SEGMENT = "(?:en|es|fr|de|pt-BR)";

export const NORTH_STAR_PREVIEW_PATH_PATTERN_SOURCE =
  `^/(?:${LOCALE_SEGMENT}/)?admin/north-star(?:/|$)` as const;

export const NORTH_STAR_PREVIEW_PATH_RE = new RegExp(
  NORTH_STAR_PREVIEW_PATH_PATTERN_SOURCE,
);

function pathnameFrom(value: string): string {
  try {
    return new URL(value, "https://internal-preview.invalid").pathname;
  } catch {
    return value.split(/[?#]/, 1)[0] ?? "";
  }
}

/** True only for the protected north-star admin subtree. */
export function isNorthStarPreviewPath(value: string): boolean {
  return NORTH_STAR_PREVIEW_PATH_RE.test(pathnameFrom(value));
}

