import Image from "next/image";

export default function AuthorsEditorialJourney() {
  return (
    <section className="bg-background py-16 md:py-32">
      <div className="@container mx-auto max-w-4xl px-6">
        <div className="text-center">
          <h2 className="text-foreground text-balance text-4xl font-semibold">
            How guidance earns trust
          </h2>
          <p className="text-muted-foreground mx-auto mt-4 max-w-md text-balance text-lg">
            From operating experience to reviewed, maintained guidance — every stage has an owner.
          </p>
        </div>

        <div className="relative mt-20">
          <div
            aria-hidden
            className="bg-border mask-y-from-85% @max-md:hidden absolute left-1/2 top-0 h-full w-px -translate-x-1/2"
          />

          <div className="space-y-16">
            <div className="@max-md:flex-col flex items-center justify-center gap-8 md:gap-16">
              <div className="bg-card ring-border shadow-black/3 -rotate-6 p-3 shadow-xl ring-1 md:p-4">
                <div className="before:border-foreground/10 before:z-1 relative aspect-[4/3] w-40 overflow-hidden before:absolute before:inset-0 before:border md:w-52">
                  <div
                    aria-hidden
                    className="bg-linear-to-r z-1 pointer-events-none absolute inset-0 m-auto size-32 rounded-full from-purple-400 via-blue-400 to-amber-500 opacity-35 mix-blend-overlay blur-2xl"
                  />
                  <Image
                    src="/landing-v2-assets/operators/kishi.webp"
                    alt="Kishi working on FiveMCoach guidance"
                    width={400}
                    height={300}
                    className="size-full object-cover grayscale"
                  />
                </div>
                <p className="text-muted-foreground mt-2 text-xs">Real FiveM operating experience</p>
              </div>
              <div
                aria-hidden
                className="bg-background @max-md:hidden ring-foreground/10 z-10 flex size-4 -translate-x-3/4 items-center justify-center rounded-full ring-2 md:-translate-x-full"
              />
              <div className="w-40 md:w-52">
                <p className="text-foreground font-medium">Operating experience</p>
                <p className="text-muted-foreground mt-1 text-sm">
                  Guidance starts with real server, development, store, and support work.
                </p>
              </div>
            </div>

            <div className="@max-md:flex-col @md:flex-row-reverse flex items-center justify-center gap-8 md:gap-16">
              <div className="bg-card ring-foreground/5 shadow-black/3 rotate-6 p-3 shadow-xl ring-1 md:p-4">
                <div className="before:border-foreground/10 before:z-1 relative aspect-[4/3] w-40 overflow-hidden before:absolute before:inset-0 before:border md:w-52">
                  <div
                    aria-hidden
                    className="bg-linear-to-r z-1 pointer-events-none absolute inset-0 m-auto size-32 rounded-full from-pink-400 via-teal-400 to-orange-500 opacity-35 mix-blend-overlay blur-2xl"
                  />
                  <Image
                    src="/images/blog/audit-fivem-script-compatibility-before-launch.webp"
                    alt="FiveM compatibility review"
                    width={400}
                    height={300}
                    className="size-full object-cover grayscale"
                  />
                </div>
                <p className="text-muted-foreground mt-2 text-xs">Checked against practical constraints</p>
              </div>
              <div
                aria-hidden
                className="bg-background @max-md:hidden ring-foreground/10 z-10 flex size-4 translate-x-3/4 items-center justify-center rounded-full ring-2 md:translate-x-full"
              />
              <div className="@md:text-right w-40 md:w-52">
                <p className="text-foreground font-medium">Technical review</p>
                <p className="text-muted-foreground mt-1 text-sm">
                  Claims, examples, boundaries, and source links are checked before publishing.
                </p>
              </div>
            </div>

            <div className="@max-md:flex-col flex items-center justify-center gap-8 md:gap-16">
              <div className="bg-card ring-foreground/5 shadow-black/3 -rotate-3 p-3 shadow-xl ring-1 md:p-4">
                <div className="before:border-foreground/10 before:z-1 relative aspect-[4/3] w-40 overflow-hidden before:absolute before:inset-0 before:border md:w-52">
                  <div
                    aria-hidden
                    className="bg-linear-to-r z-1 pointer-events-none absolute inset-0 m-auto size-32 rounded-full from-emerald-400 via-cyan-400 to-blue-500 opacity-25 mix-blend-overlay blur-2xl"
                  />
                  <Image
                    src="/images/blog/fivem-coach-features.webp"
                    alt="Published FiveMCoach guidance"
                    width={400}
                    height={300}
                    className="size-full object-cover grayscale"
                  />
                </div>
                <p className="text-muted-foreground mt-2 text-xs">Named, dated, and maintained</p>
              </div>
              <div
                aria-hidden
                className="bg-background @max-md:hidden ring-primary z-10 flex size-4 -translate-x-3/4 items-center justify-center rounded-full ring-2 md:-translate-x-full"
              />
              <div className="w-40 md:w-52">
                <p className="text-foreground font-medium">Published guidance</p>
                <p className="text-muted-foreground mt-1 text-sm">
                  Every retained guide keeps a visible author, date, and editorial responsibility.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
