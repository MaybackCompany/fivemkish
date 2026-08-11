import { buildFaqPage } from "@/lib/jsonld";

export interface FaqItem {
  question: string;
  answer: string;
}

interface PageFaqProps {
  items: readonly FaqItem[];
  eyebrow?: string;
}

/**
 * Answer-first FAQ block + FAQPage JSON-LD from ONE source of truth. Each
 * question renders as an <h2> so the page gains real, scannable, AI-citable
 * heading structure (the /for pages shipped with a single H2 and no FAQ/Article
 * schema, which made them near-uncitable). Answers are plain strings supplied
 * by the caller: keep them free of income / earnings / revenue claims
 * (site-wide zero-income lock) and free of em dashes / emoji per copy rules.
 */
export function PageFaq({ items, eyebrow = "Common questions" }: PageFaqProps) {
  // Route the emitted JSON-LD through the single FAQPage builder seam
  // (src/lib/jsonld.ts) — same construction as faqJsonLd. The visible FAQ markup
  // below is unchanged.
  const faqSchema = buildFaqPage(items.map((it) => ({ q: it.question, a: it.answer })));

  return (
    <section className="bg-background py-16 md:py-24 px-4 md:px-8">
      <div className="mx-auto max-w-3xl">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-6">
          {eyebrow}
        </p>
        <div className="divide-y divide-border rounded-xl border border-border bg-card">
          {items.map((it) => (
            <div key={it.question} className="p-5">
              <h2 className="font-display text-base font-semibold text-foreground">
                {it.question}
              </h2>
              <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                {it.answer}
              </p>
            </div>
          ))}
        </div>
      </div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
    </section>
  );
}

