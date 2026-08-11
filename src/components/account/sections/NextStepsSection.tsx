"use client";

import { JourneyCard } from "@/components/account/JourneyCard";

export function NextStepsSection() {
  return (
    <section id="next-steps" className="scroll-mt-24 space-y-4">
      <header className="flex flex-col gap-1.5">
        <h2 className="font-display text-[15px] font-semibold text-foreground">Next steps</h2>
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          Activation milestones and your selected path.
        </p>
      </header>
      <JourneyCard />
    </section>
  );
}

