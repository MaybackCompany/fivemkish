import Image from "next/image";

const standards = [
  {
    name: "Public evidence",
    role: "A relationship readers can independently verify",
    image: "/landing-v2-assets/operators/quasar.webp",
  },
  {
    name: "Member benefit",
    role: "A useful outcome for FiveM builders",
    image: "/landing-v2-assets/operators/kishi.webp",
  },
  {
    name: "Clear boundaries",
    role: "Commercial and editorial terms stated plainly",
    image: "/landing-v2-assets/operators/red.webp",
  },
] as const;

export default function PartnersDirectory() {
  return (
    <section className="bg-background py-16 md:py-32">
      <div className="@container mx-auto max-w-5xl px-6 text-center">
        <h2 className="text-foreground mx-auto max-w-xs text-balance text-4xl font-semibold">
          Verified collaboration
        </h2>
        <div className="mt-12">
          <div className="flex flex-wrap items-center justify-center gap-6 md:gap-12">
            <div className="*:h-6 *:w-fit">
              <Image
                src="/logos/brands/zerotrust.webp"
                alt="ZeroTrust"
                width={128}
                height={128}
              />
            </div>
          </div>
        </div>
        <div />

        <div className="mt-32">
          <h2 className="text-foreground text-4xl font-semibold">What partnership means here</h2>

          <div className="@md:grid-cols-2 @2xl:grid-cols-3 mt-12 grid gap-x-6 gap-y-8">
            {standards.map((standard) => (
              <div key={standard.name} className="flex flex-col items-center gap-3">
                <div className="before:border-foreground/15 relative size-12 shrink-0 rounded-full before:absolute before:inset-0 before:rounded-full before:border">
                  <Image
                    className="size-full rounded-full"
                    src={standard.image}
                    alt={standard.name}
                    width={64}
                    height={64}
                  />
                </div>
                <div>
                  <p className="text-foreground text-sm font-medium">{standard.name}</p>
                  <p className="text-muted-foreground mt-0.5 text-sm">{standard.role}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
