import { createNavigation } from "next-intl/navigation";
import { routing } from "./routing";

/**
 * Locale-aware Link, useRouter, usePathname, redirect, getPathname.
 * Import from here instead of `next/link` / `next/navigation` for any
 * href that points to a page under [locale].
 *
 * External links, hash anchors, and /api/* routes can use the plain
 * next/link.
 */
export const { Link, useRouter, usePathname, redirect, getPathname } =
  createNavigation(routing);

