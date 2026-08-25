import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import TermsPage, { generateMetadata as termsMetadata } from "@/app/[locale]/(marketing)/terms/page";
import RefundPage, { generateMetadata as refundMetadata } from "@/app/[locale]/(marketing)/refund/page";
import EulaPage from "@/app/[locale]/(marketing)/eula/page";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={String(href)} {...props}>{children}</a>
  ),
}));

const params = Promise.resolve({ locale: "en" });

describe("public legal offer truth", () => {
  it("does not promise outcomes, immediate scoped delivery, or retired public offers", async () => {
    const terms = renderToStaticMarkup(await TermsPage({ params }));
    const refunds = renderToStaticMarkup(await RefundPage({ params }));
    const eula = renderToStaticMarkup(await EulaPage({ params }));
    const metadata = JSON.stringify([
      await termsMetadata({ params }),
      await refundMetadata({ params }),
    ]);
    const output = `${terms}\n${refunds}\n${eula}\n${metadata}`;

    expect(output).not.toMatch(
      /until you (?:do|reach)|stand behind your outcome|agreed result|results commitment|all .*coaching.*development hours.*delivered immediately|monthly, quarterly, yearly, and lifetime|hello@quasaruniversity\.com/i,
    );
    expect(output).toContain("contact@fivemcoach.com");
    expect(output).toMatch(/does not guarantee.*result/i);
  });
});
