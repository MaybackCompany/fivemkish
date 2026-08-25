import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function source(file: string) {
  return fs.readFileSync(path.join(process.cwd(), "src/components", file), "utf8");
}

describe("company Tailark compositions", () => {
  it("keeps the team-13 alternating editorial timeline structure", () => {
    const component = source("team-13.tsx");

    expect(component).toContain("@container mx-auto max-w-4xl px-6");
    expect(component).toContain("absolute left-1/2 top-0 h-full w-px");
    expect(component).toContain("@md:flex-row-reverse");
    expect(component.match(/aspect-\[4\/3\] w-40/g)).toHaveLength(3);
  });

  it("keeps the investors-1 centered logo and secondary grid hierarchy", () => {
    const component = source("investors-1.tsx");

    expect(component).toContain("@container mx-auto max-w-5xl px-6 text-center");
    expect(component).toContain("flex flex-wrap items-center justify-center");
    expect(component).toContain("@md:grid-cols-2 @2xl:grid-cols-3");
    expect(component).toContain('/logos/brands/zerotrust.webp');
    expect(component).toContain('className="*:h-6 *:w-fit"');
    expect(component).toContain('width={128}');
    expect(component).toContain('height={128}');
    expect(component).toContain('width={64}');
    expect(component).toContain('height={64}');
    expect(component).toContain('className="size-full rounded-full"');
    expect(component).toContain('alt={standard.name}');
    expect(component).toContain('className="text-foreground mx-auto max-w-xs text-balance text-4xl font-semibold"');
    expect(component).toContain('className="text-foreground text-4xl font-semibold"');
    expect(component).toContain('className="mt-12"');
    expect(component).toContain('className="mt-32"');
    expect(component).not.toContain("object-cover");
  });
});
