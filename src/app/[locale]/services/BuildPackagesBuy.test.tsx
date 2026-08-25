import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/providers/CurrencyProvider", () => ({
  useCurrency: () => ({ currency: "EUR" }),
}));

import { BUILD_PACKAGES, buildPackagesJsonLd } from "@/lib/build-packages";
import { BuildPackagesBuy } from "./BuildPackagesBuy";

const BANNED_PUBLIC_PACKAGE_CLAIMS =
  /get players|live in|10 to 14|10-14|48 hours|30 days|most popular|free vps|3 months of vip|priority build|services if bought separately/i;

describe("public build-package presentation", () => {
  it("keeps unsupported claims out of rendered cards and Product schema", () => {
    const html = renderToStaticMarkup(
      <BuildPackagesBuy packages={BUILD_PACKAGES} selectedSlugs={new Set()} onToggle={() => {}} />,
    );
    const schema = JSON.stringify(buildPackagesJsonLd("en"));

    expect(html).not.toMatch(BANNED_PUBLIC_PACKAGE_CLAIMS);
    expect(schema).not.toMatch(BANNED_PUBLIC_PACKAGE_CLAIMS);
    expect(html).toContain("Timeline confirmed in the written scope");
  });
});
