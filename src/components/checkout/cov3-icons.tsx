// Checkout v3 icon set (Claude-design handoff): distinct, purpose-built marks
// instead of generic checkmarks. Stroke-based, currentColor, sized by parent.

interface IconProps {
  size?: number;
  className?: string;
}

function svgProps(size: number, viewBox: string, className?: string) {
  return {
    width: size,
    height: size,
    viewBox,
    fill: "none" as const,
    className,
    "aria-hidden": true as const,
  };
}

/** Broadcast wave: live coaching. */
export function IconBroadcast({ size = 17, className }: IconProps) {
  return (
    <svg {...svgProps(size, "0 0 18 18", className)}>
      <circle cx="9" cy="9" r="2.1" fill="currentColor" />
      <path
        d="M5.4 5.4 A5.1 5.1 0 0 0 5.4 12.6 M12.6 5.4 A5.1 5.1 0 0 1 12.6 12.6 M3.4 3.4 A7.9 7.9 0 0 0 3.4 14.6 M14.6 3.4 A7.9 7.9 0 0 1 14.6 14.6"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Code brackets: curriculum / script development. */
export function IconCode({ size = 17, className }: IconProps) {
  return (
    <svg {...svgProps(size, "0 0 18 18", className)}>
      <path
        d="M6.4 5.5 L3 9 L6.4 12.5 M11.6 5.5 L15 9 L11.6 12.5 M10.2 3.6 L7.8 14.4"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Rocket: launch playbooks. */
export function IconRocket({ size = 17, className }: IconProps) {
  return (
    <svg {...svgProps(size, "0 0 18 18", className)}>
      <path
        d="M9 2.2 C11.6 3.6 12.8 6.2 12.6 9.4 L9 12 L5.4 9.4 C5.2 6.2 6.4 3.6 9 2.2 Z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <circle cx="9" cy="7.2" r="1.4" stroke="currentColor" strokeWidth="1.2" />
      <path
        d="M6.6 11.4 C5.4 12 5 13.4 5.1 14.8 C6.5 14.7 7.6 14 8.2 13 M11.4 11.4 C12.6 12 13 13.4 12.9 14.8 C11.5 14.7 10.4 14 9.8 13"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Price tag: monetization. */
export function IconTag({ size = 17, className }: IconProps) {
  return (
    <svg {...svgProps(size, "0 0 18 18", className)}>
      <path
        d="M3.2 8 L8 3.2 H14.8 V10 L10 14.8 L3.2 8 Z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <circle cx="11.4" cy="6.6" r="1.05" fill="currentColor" />
    </svg>
  );
}

/** Chat bubble: community / Discord. */
export function IconChat({ size = 17, className }: IconProps) {
  return (
    <svg {...svgProps(size, "0 0 18 18", className)}>
      <path
        d="M3 7.4 C3 5.2 4.8 3.8 7 3.8 H11 C13.2 3.8 15 5.2 15 7.4 V8.8 C15 11 13.2 12.4 11 12.4 H8 L4.8 14.8 V12.2 C3.7 11.6 3 10.4 3 9 Z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <circle cx="7" cy="8.1" r="0.85" fill="currentColor" />
      <circle cx="9.5" cy="8.1" r="0.85" fill="currentColor" />
      <circle cx="12" cy="8.1" r="0.85" fill="currentColor" />
    </svg>
  );
}

/** Two people: team seats. */
export function IconSeats({ size = 17, className }: IconProps) {
  return (
    <svg {...svgProps(size, "0 0 18 18", className)}>
      <circle cx="7" cy="6" r="2.3" stroke="currentColor" strokeWidth="1.3" />
      <path
        d="M2.6 14.4 C2.9 11.4 4.7 9.8 7 9.8 C9.3 9.8 11.1 11.4 11.4 14.4"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <path
        d="M11.4 4.1 A2.3 2.3 0 0 1 11.4 8.5 M12.8 10 C14.2 10.5 15.2 11.9 15.4 14.4"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Lightning bolt: the social-proof line. */
export function IconBolt({ size = 13, className }: IconProps) {
  return (
    <svg {...svgProps(size, "0 0 16 16", className)}>
      <path
        d="M8.8 1.8 L4 8.6 H7.4 L6.6 14.2 L11.6 7.2 H8.2 Z"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Filled star for the reviews header. */
export function IconStar({ size = 12, className }: IconProps) {
  return (
    <svg {...svgProps(size, "0 0 14 14", className)}>
      <path
        d="M7 1.2 L8.7 4.9 L12.7 5.4 L9.8 8.1 L10.5 12 L7 10.1 L3.5 12 L4.2 8.1 L1.3 5.4 L5.3 4.9 Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** The five included-feature icons in display order. */
export const FEATURE_ICONS = [IconBroadcast, IconCode, IconRocket, IconTag, IconChat];

