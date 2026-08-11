// Catalog taxonomy locked 2026-07-24 (docs/DECISIONS.md "Classroom catalog reorg").
// Categories are the 7 filter pills (one per course, stored on Course.category);
// shelves are the 5 curated journey rows the default catalog view groups them
// into. Keep both lists here — the UI derives everything from this file.

export const COURSE_CATEGORIES = [
  "Server Setup",
  "Lua",
  "Script Builds",
  "UI & Design",
  "Security",
  "Mapping",
  "Business",
] as const;

export type CourseCategory = (typeof COURSE_CATEGORIES)[number];

export interface Shelf {
  key: string;
  label: string;
  /** One-line supporting copy under the shelf heading. */
  blurb: string;
  categories: readonly CourseCategory[];
}

/** Journey order: setup -> language -> building -> hardening -> growth. */
export const SHELVES: readonly Shelf[] = [
  {
    key: "start-here",
    label: "Start Here",
    blurb: "Stand up your first server before anything else.",
    categories: ["Server Setup"],
  },
  {
    key: "learn-lua",
    label: "Learn Lua",
    blurb: "The language every FiveM script is built on.",
    categories: ["Lua"],
  },
  {
    key: "build-scripts",
    label: "Build Scripts",
    blurb: "Project builds and the craft around them.",
    categories: ["Script Builds", "UI & Design"],
  },
  {
    key: "ship-it-safely",
    label: "Ship It Safely",
    blurb: "Secure your code and your community.",
    categories: ["Security"],
  },
  {
    key: "grow-your-server",
    label: "Grow Your Server",
    blurb: "Beyond code: the world and the business.",
    categories: ["Business", "Mapping"],
  },
];

/** Shelf a category belongs to; unknown categories fall into the last shelf. */
export function shelfForCategory(category: string | null | undefined): Shelf {
  const match = SHELVES.find((shelf) =>
    (shelf.categories as readonly string[]).includes(category ?? ""),
  );
  return match ?? SHELVES[SHELVES.length - 1];
}

