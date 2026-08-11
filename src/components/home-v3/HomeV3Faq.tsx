export interface HomeV3FaqItem {
  id: string;
  question: string;
  answer: string;
}

export function HomeV3Faq({ headline, items }: { headline: string; items: readonly HomeV3FaqItem[] }) {
  return (
    <section className="px-4 py-16 md:px-8 md:py-24">
      <div className="mx-auto max-w-3xl">
        <h2 className="font-display text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
          {headline}
        </h2>
        <div className="mt-8 divide-y divide-border border-y border-border">
          {items.map((item, index) => (
            <details key={item.id} open={index === 0} className="group py-5">
              <summary className="cursor-pointer list-none pr-8 text-sm font-semibold text-foreground marker:hidden">
                {item.question}
              </summary>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

