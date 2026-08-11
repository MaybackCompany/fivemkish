import type { TestimonialsBlock as TestimonialsBlockT } from "@/lib/blog-blocks/types";

// Proof & Layout — testimonial marquee (design js/blocks.jsx TestimonialMarquee).
// Server component: the auto-scroll + pause-on-hover is pure CSS in blog-os.css
// (.marquee / .marquee-track, gated by prefers-reduced-motion). Reuses the
// existing .mq-card markup. The item list is duplicated so the loop is seamless.

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export default function TestimonialsBlock({
  block,
}: {
  block: TestimonialsBlockT;
}): React.ReactElement | null {
  const items = block.items?.filter((t) => t && t.quote?.trim() && t.name?.trim()) ?? [];
  if (items.length === 0) return null;

  const loop = [...items, ...items];

  return (
    <div className="marquee" aria-label="Reader testimonials">
      <div className="marquee-track">
        {loop.map((t, i) => (
          <figure className="mq-card" key={i} aria-hidden={i >= items.length || undefined}>
            <blockquote className="q">&ldquo;{t.quote}&rdquo;</blockquote>
            <figcaption className="by">
              <span className="av" aria-hidden="true">
                {initials(t.name)}
              </span>
              <span>
                <span className="nm">{t.name}</span>
                {t.who && <span className="role">{t.who}</span>}
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}

