/**
 * Public marketing links shared by the rendered navigation, footer, and their
 * integration tests. Tests can assert the same configuration the components
 * map without parsing component implementation source.
 */
export type PublicNavigationIcon =
  | "ai"
  | "school"
  | "launch"
  | "affiliates"
  | "contact"
  | "stories"
  | "product"
  | "solutions"
  | "server-owner"
  | "developer"
  | "tebex"
  | "existing-server"
  | "services"
  | "about"
  | "authors"
  | "partners"
  | "careers"
  | "socials"
  | "plans"
  | "membership"
  | "vip"
  | "enterprise";

export interface PublicNavigationLink {
  href: string;
  label: string;
  description: string;
  icon: PublicNavigationIcon;
}

export interface PublicNavigationGroup {
  label: "Product" | "Solutions" | "Plans" | "Company" | "Blog";
  href?: string;
  links: readonly PublicNavigationLink[];
}

export const PUBLIC_NAVIGATION: readonly PublicNavigationGroup[] = [
  {
    label: "Product",
    links: [
      { href: "/product", label: "Product overview", description: "See how School, resources, community, and guidance fit together", icon: "product" },
      { href: "/#method", label: "How FiveMCoach works", description: "See the paths, guidance, and implementation options", icon: "ai" },
      { href: "/school", label: "FiveM School", description: "Follow structured learning paths for your role", icon: "school" },
      { href: "/blog/7-day-fivem-server-launch-playbook", label: "Launch system", description: "Use the practical server launch checklist", icon: "launch" },
    ],
  },
  {
    label: "Solutions",
    links: [
      { href: "/solutions", label: "Solutions overview", description: "Choose the route that matches your current work", icon: "solutions" },
      { href: "/for/server-owners", label: "Server owners", description: "Build, launch, fix, and grow a FiveM server", icon: "server-owner" },
      { href: "/for/developers", label: "Developers", description: "Build, debug, and publish better resources", icon: "developer" },
      { href: "/for/tebex-sellers", label: "Tebex sellers", description: "Improve scripts, store quality, support, and conversion", icon: "tebex" },
      { href: "/for/existing-servers", label: "Existing servers", description: "Address lag, retention, economy, and technical debt", icon: "existing-server" },
      { href: "/services", label: "Services", description: "Request focused help for a defined scope", icon: "services" },
    ],
  },
  {
    label: "Plans",
    links: [
      { href: "/plans", label: "Compare plans", description: "Compare support levels, prices, limits, and next steps", icon: "plans" },
      { href: "/plans/membership", label: "Membership", description: "DIY paths, resources, School, community, and standard support", icon: "membership" },
      { href: "/plans/vip", label: "VIP", description: "Private guidance and recurring project reviews", icon: "vip" },
      { href: "/plans/enterprise", label: "Enterprise", description: "Qualified, scoped implementation work", icon: "enterprise" },
    ],
  },
  {
    label: "Company",
    links: [
      { href: "/about", label: "About FiveMCoach", description: "Understand the team, operating model, and standards", icon: "about" },
      { href: "/authors", label: "Authors", description: "Meet the people responsible for our published guidance", icon: "authors" },
      { href: "/partners", label: "Partners", description: "See verified collaborations and ecosystem relationships", icon: "partners" },
      { href: "/careers", label: "Careers", description: "Explore ways to build and teach with FiveMCoach", icon: "careers" },
      { href: "/socials", label: "Community", description: "Find our Discord, videos, journal, newsletter, and contact routes", icon: "socials" },
      { href: "/customer-stories", label: "Customer stories", description: "Review the evidence policy and any consented stories", icon: "stories" },
      { href: "/affiliates", label: "Affiliates", description: "Share FiveMCoach and earn recurring commission", icon: "affiliates" },
      { href: "/contact", label: "Contact", description: "Ask about a project, support, or the right next step", icon: "contact" },
    ],
  },
  { label: "Blog", href: "/blog", links: [] },
] as const;

export function publicNavigationDestinations(): string[] {
  return PUBLIC_NAVIGATION.flatMap((group) =>
    group.links.length > 0 ? group.links.map((link) => link.href) : group.href ? [group.href] : [],
  );
}

export const PUBLIC_FOOTER_NAVIGATION = [
  {
    heading: "Offers",
    links: PUBLIC_NAVIGATION.find((group) => group.label === "Plans")?.links.map(
      ({ label, href }) => ({ label, href }),
    ) ?? [],
  },
  {
    heading: "Learn",
    links: [
      { label: "Product", href: "/product" },
      { label: "Solutions", href: "/solutions" },
      { label: "Server owners", href: "/for/server-owners" },
      { label: "Developers", href: "/for/developers" },
      { label: "Tebex sellers", href: "/for/tebex-sellers" },
      { label: "Existing servers", href: "/for/existing-servers" },
      { label: "FiveM School", href: "/school" },
      { label: "Sample server audit", href: "/sample-audit" },
      { label: "FiveM mistakes", href: "/mistakes" },
      { label: "Blog", href: "/blog" },
      { label: "Customer stories", href: "/customer-stories" },
    ],
  },
  {
    heading: "Company",
    links: [
      { label: "About", href: "/about" },
      { label: "Authors", href: "/authors" },
      { label: "Kishi", href: "/authors/kishi" },
      { label: "Partners", href: "/partners" },
      { label: "Careers", href: "/careers" },
      { label: "Community", href: "/socials" },
      { label: "Affiliates", href: "/affiliates" },
      { label: "Contact", href: "/contact" },
      { label: "Support", href: "/services" },
      { label: "Enterprise application", href: "/apply?offer=enterprise" },
      { label: "Member sign in", href: "/sign-in" },
    ],
  },
  {
    heading: "Legal",
    links: [
      { label: "Terms", href: "/terms" },
      { label: "Privacy", href: "/privacy" },
      { label: "Refund policy", href: "/refund" },
      { label: "EULA", href: "/eula" },
      { label: "Sitemap", href: "/sitemap.xml" },
    ],
  },
] as const;

export const MORE_LINKS = [
  { href: "/about", key: "about", descKey: "aboutDesc" },
  { href: "/partners", key: "partners", descKey: "partnersDesc" },
  { href: "/affiliates", key: "affiliates", descKey: "affiliatesDesc" },
  { href: "/contact", key: "contact", descKey: "contactDesc" },
] as const;

export const COMPANY_LINKS = [
  { label: "About", href: "/about" },
  { label: "Authors", href: "/authors" },
  { label: "Partners", href: "/partners" },
  { label: "Careers", href: "/careers" },
  { label: "Community", href: "/socials" },
  { label: "Contact", href: "/contact" },
  { label: "Affiliates", href: "/affiliates" },
  { label: "Enterprise", href: "/plans/enterprise" },
  {
    label: "contact@fivemcoach.com",
    href: "mailto:contact@fivemcoach.com",
  },
] as const;
