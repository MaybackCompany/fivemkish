// Authored course catalog — one source of truth for the classroom's three
// audience tracks (CLOUD-DESIGN-PROMPT.md §2: server owners / developers /
// entrepreneurs). Consumed by prisma/seed.ts (fresh installs) and
// scripts/seed-course-content.ts (live backfill + draft-course migration).
//
// The Developer and Entrepreneur courses replace the original empty template
// drafts ("Plan Your Workshop", "Mindful Biz Academy") via `oldSlug`. They are
// published — admins can still edit, unpublish, or delete any course from
// /admin/courses (PUT/DELETE /api/admin/courses/[id]).

import type { CourseContent } from "./types.js";
import { FIVEM_FUNDAMENTALS_LESSONS } from "./fivem-fundamentals.js";
import { FIVEM_SCRIPTING_LESSONS } from "./fivem-scripting.js";
import { SELLING_FIVEM_LESSONS } from "./selling-fivem.js";

export const COURSE_CONTENT: CourseContent[] = [
  {
    slug: "fivem-fundamentals",
    title: "FiveM Server Fundamentals",
    description:
      "Everything you need to start, configure, and manage a FiveM server from scratch. Covers installation, resources, databases, and player management.",
    permissionLevel: 1,
    published: true,
    position: 0,
    lessons: FIVEM_FUNDAMENTALS_LESSONS,
  },
  {
    slug: "fivem-scripting",
    oldSlug: "plan-your-workshop",
    title: "FiveM Scripting Foundations",
    description:
      "Build and ship your own FiveM resources. Learn the resource model, the client/server trust boundary and events, and how to wire up a working NUI.",
    permissionLevel: 2,
    published: true,
    position: 1,
    lessons: FIVEM_SCRIPTING_LESSONS,
  },
  {
    slug: "selling-fivem",
    oldSlug: "mindful-biz-academy",
    title: "Selling FiveM Scripts",
    description:
      "Turn your scripts into recurring revenue. Package and protect your code, choose between Tebex and the Cfx.re Marketplace, and price and launch with confidence.",
    permissionLevel: 2,
    published: true,
    position: 2,
    lessons: SELLING_FIVEM_LESSONS,
  },
];

