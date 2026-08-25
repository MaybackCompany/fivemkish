// One recognizable mark per storefront category — used by the ServiceStore
// section headings. (Card headers are authored SVG scenes; see service-scenes.ts.)

import { Server, Code2, Palette, Globe, Compass, LifeBuoy, GraduationCap, type LucideIcon } from "@/components/icons";
import type { ServiceCategory } from "@/lib/service-catalog";

export const CATEGORY_ICON: Record<ServiceCategory, LucideIcon> = {
  "server-setup": Server,
  development: Code2,
  "branding-discord": Palette,
  websites: Globe,
  "audits-strategy": Compass,
  "monthly-support": LifeBuoy,
  coaching: GraduationCap,
};
