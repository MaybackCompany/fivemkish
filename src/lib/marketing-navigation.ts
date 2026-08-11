/**
 * Public marketing links shared by the rendered navigation, footer, and their
 * integration tests. Tests can assert the same configuration the components
 * map without parsing component implementation source.
 */
export const MORE_LINKS = [
  { href: "/start-here", key: "startHere", descKey: "startHereDesc" },
  { href: "/about", key: "about", descKey: "aboutDesc" },
  { href: "/blog", key: "blog", descKey: "blogDesc" },
  { href: "/partners", key: "partners", descKey: "partnersDesc" },
  { href: "/compatibility", key: "compatibility", descKey: "compatibilityDesc" },
  { href: "/affiliates", key: "affiliates", descKey: "affiliatesDesc" },
  { href: "/contact", key: "contact", descKey: "contactDesc" },
] as const;

export const COMPANY_LINKS = [
  { label: "About", href: "/about" },
  { label: "Partners", href: "/partners" },
  { label: "Start here", href: "/start-here" },
  { label: "Contact", href: "/contact" },
  { label: "Affiliates", href: "/affiliates" },
  {
    label: "hello@quasaruniversity.com",
    href: "mailto:hello@quasaruniversity.com",
  },
] as const;

