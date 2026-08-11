import {
  ZEROTRUST_ANNOUNCEMENT_URL,
  ZEROTRUST_DOCS_URL,
  ZEROTRUST_HOSTS,
  ZEROTRUST_LINK_REL,
  ZEROTRUST_PRODUCT_URL,
} from "@/lib/zerotrust";

export type PartnerRelationshipClassification = "editorial" | "sponsored";
export type PartnerLinkKind =
  | "official"
  | "docs"
  | "social"
  | "announcement";

export interface PartnerDefinition {
  id: string;
  name: string;
  category: string;
  logo: {
    src: string;
    width: number;
    height: number;
  };
  paragraphs: string[];
  facts: Array<{
    value: string;
    label: string;
    kind: PartnerLinkKind;
    sourceUrl: string;
    checkedAt: string;
  }>;
  relationship: {
    classification: PartnerRelationshipClassification;
    disclosure: string;
  };
  approvedHosts: string[];
  links: Array<{
    kind: PartnerLinkKind;
    label: string;
    href: string;
  }>;
  jointContent: Array<{
    title: string;
    href: string;
    host: "fivemcoach" | "partner";
  }>;
}

const CHECKED_AT = "2026-08-11";

export const PARTNERS: readonly PartnerDefinition[] = [
  {
    id: "fiveforge",
    name: "FiveForge",
    category: "FiveM asset tooling",
    logo: {
      src: "/logos/brands/fiveforge.svg",
      width: 440,
      height: 96,
    },
    paragraphs: [
      "FiveForge provides browser-based tools for creating and adapting FiveM props, vehicles, liveries, clothing, and other visual assets. Its workflow packages the output as a resource you can add to a server.",
      "The overlap is practical: FiveM Coach helps owners decide what their server needs and execute the build in the right order. FiveForge handles the asset workflow when that plan calls for custom visuals.",
      "FiveForge runs the Blender, Sollumz, and CodeWalker toolchain on its own machines, so creators can configure assets in a browser instead of installing that local stack. Test every exported resource on a staging server before moving it live.",
    ],
    facts: [
      {
        value: "Browser-based",
        label: "Asset workflow",
        kind: "official",
        sourceUrl: "https://five-forge.com/",
        checkedAt: CHECKED_AT,
      },
      {
        value: "Drop-in",
        label: "FiveM resource exports",
        kind: "official",
        sourceUrl: "https://five-forge.com/",
        checkedAt: CHECKED_AT,
      },
      {
        value: "No local tools",
        label: "Blender and CodeWalker run remotely",
        kind: "official",
        sourceUrl: "https://five-forge.com/",
        checkedAt: CHECKED_AT,
      },
    ],
    relationship: {
      classification: "editorial",
      disclosure:
        "Partnership disclosure: FiveForge and FiveM Coach list one another as partners. This is an unpaid editorial relationship, and FiveForge does not pay for placement on this page.",
    },
    approvedHosts: ["five-forge.com"],
    links: [
      {
        kind: "official",
        label: "Visit FiveForge",
        href: "https://five-forge.com/",
      },
      {
        kind: "official",
        label: "View FiveForge's partner page",
        href: "https://five-forge.com/partners",
      },
    ],
    jointContent: [],
  },
  {
    id: "zerotrust",
    name: "ZeroTrust",
    category: "FiveM server security",
    logo: {
      src: "/logos/brands/zerotrust.webp",
      width: 128,
      height: 128,
    },
    paragraphs: [
      "ZeroTrust provides a maintained anticheat layer for FiveM servers, with dashboard-based visibility and controls for server operators.",
      "Its official documentation covers installation, framework setup, logging, bans, safe modes, and multi-server controls. An anticheat complements secure server-side validation; it does not replace it.",
      "FiveM Coach works on planning, implementation, and server operations. ZeroTrust focuses on the live-server protection layer, giving owners a specialist path for the security work around their build.",
    ],
    facts: [
      {
        value: "Dashboard",
        label: "Server and player visibility",
        kind: "official",
        sourceUrl: ZEROTRUST_PRODUCT_URL,
        checkedAt: CHECKED_AT,
      },
      {
        value: "Cross-server",
        label: "Player intelligence and bans",
        kind: "docs",
        sourceUrl: ZEROTRUST_DOCS_URL,
        checkedAt: CHECKED_AT,
      },
      {
        value: "Official docs",
        label: "Installation and controls",
        kind: "docs",
        sourceUrl: ZEROTRUST_DOCS_URL,
        checkedAt: CHECKED_AT,
      },
    ],
    relationship: {
      classification: "sponsored",
      disclosure:
        "Partnership disclosure: FiveM Coach and ZeroTrust have a commercial partnership. Links to ZeroTrust are marked as sponsored. Evaluate the product against your own technical and support requirements.",
    },
    approvedHosts: [...ZEROTRUST_HOSTS],
    links: [
      {
        kind: "official",
        label: "Visit ZeroTrust",
        href: ZEROTRUST_PRODUCT_URL,
      },
      {
        kind: "docs",
        label: "Read ZeroTrust documentation",
        href: ZEROTRUST_DOCS_URL,
      },
    ],
    jointContent: [
      {
        title: "FiveM Coach partners with ZeroTrust",
        href: "/blog/fivemcoach-partners-with-zerotrust-anticheat",
        host: "fivemcoach",
      },
      {
        title: "ZeroTrust's partnership announcement",
        href: ZEROTRUST_ANNOUNCEMENT_URL,
        host: "partner",
      },
    ],
  },
];

export function partnerLinkRel(
  partner: Pick<PartnerDefinition, "relationship">,
): string {
  return partner.relationship.classification === "sponsored"
    ? ZEROTRUST_LINK_REL
    : "noopener noreferrer";
}

function isValidReviewDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

function isSafeLocalPath(value: string): boolean {
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return false;
  }

  try {
    const normalized = new URL(value, "https://fivemcoach.com");
    return (
      normalized.origin === "https://fivemcoach.com" &&
      normalized.pathname === value &&
      !normalized.search &&
      !normalized.hash
    );
  } catch {
    return false;
  }
}

function validateExternalUrl(
  href: string,
  approvedHosts: readonly string[],
  context: string,
  errors: string[],
) {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    errors.push(`${context} must be an absolute URL`);
    return;
  }

  if (url.protocol !== "https:") {
    errors.push(`${context} must use HTTPS`);
  }
  if (!approvedHosts.includes(url.hostname.toLowerCase())) {
    errors.push(`${context} must use an approved host`);
  }
}

export function validatePartnerRegistry(
  partners: readonly PartnerDefinition[],
): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();

  for (const partner of partners) {
    const context = `Partner ${partner.name || partner.id || "unknown"}`;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(partner.id)) {
      errors.push(`${context} id must be a non-empty lowercase URL fragment`);
    }
    if (ids.has(partner.id)) {
      errors.push(`${context} has a duplicate partner id: ${partner.id}`);
    }
    ids.add(partner.id);

    if (!partner.relationship.disclosure.trim()) {
      errors.push(`${context} requires a visible relationship disclosure`);
    }
    if (!isSafeLocalPath(partner.logo.src)) {
      errors.push(`${context} must use a safe local logo path`);
    }
    if (partner.logo.width <= 0 || partner.logo.height <= 0) {
      errors.push(`${context} logo dimensions must be positive`);
    }
    if (partner.paragraphs.length < 2 || partner.paragraphs.some((copy) => !copy.trim())) {
      errors.push(`${context} requires substantive reviewed copy`);
    }
    if (partner.facts.length !== 3) {
      errors.push(`${context} must provide exactly three sourced facts`);
    }

    const approvedHosts = partner.approvedHosts.map((host) => host.toLowerCase());
    for (const [index, fact] of partner.facts.entries()) {
      validateExternalUrl(
        fact.sourceUrl,
        approvedHosts,
        `${context} fact ${index + 1} source`,
        errors,
      );
      if (!isValidReviewDate(fact.checkedAt)) {
        errors.push(`${context} fact ${index + 1} has an invalid review date`);
      }
    }

    for (const [index, link] of partner.links.entries()) {
      validateExternalUrl(
        link.href,
        approvedHosts,
        `${context} link ${index + 1}`,
        errors,
      );
    }

    for (const [index, item] of partner.jointContent.entries()) {
      if (item.host === "fivemcoach") {
        if (!isSafeLocalPath(item.href)) {
          errors.push(
            `${context} joint content ${index + 1} must use a safe local content path`,
          );
        }
      } else {
        validateExternalUrl(
          item.href,
          approvedHosts,
          `${context} joint content ${index + 1}`,
          errors,
        );
      }
    }
  }

  return errors;
}

const registryErrors = validatePartnerRegistry(PARTNERS);
if (registryErrors.length > 0) {
  throw new Error(`Invalid partner registry:\n${registryErrors.join("\n")}`);
}

