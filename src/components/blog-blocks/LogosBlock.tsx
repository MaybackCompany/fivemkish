import type { LogosBlock as LogosBlockT } from "@/lib/blog-blocks/types";

// Proof & Layout — logo cloud marquee. Server component: the scroll loop reuses
// the existing CSS-only .marquee / .marquee-track (pause on hover, gated by
// prefers-reduced-motion). Each item renders its image when a src is given,
// otherwise a wordmark chip. The list is duplicated for a seamless loop.
// New CSS classes (integrator styles them): blk-logos, logo-chip.

export default function LogosBlock({ block }: { block: LogosBlockT }): React.ReactElement | null {
  const items = block.items?.filter((l) => l && l.name?.trim()) ?? [];
  if (items.length === 0) return null;

  const loop = [...items, ...items];

  return (
    <div className="blk-logos marquee" aria-label="Trusted by">
      <div className="marquee-track">
        {loop.map((logo, i) => (
          <span className="logo-chip" key={i} aria-hidden={i >= items.length || undefined}>
            {logo.src ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo.src} alt={logo.name} loading="lazy" decoding="async" />
            ) : (
              <span>{logo.name}</span>
            )}
          </span>
        ))}
      </div>
    </div>
  );
}

