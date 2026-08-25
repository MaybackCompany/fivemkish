import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CheckoutRailUpsells } from "./CheckoutRailUpsells";
import {
  ADDONS_BY_PATH,
  SCRIPT_BUILD_ADDONS,
  UNIVERSAL_ADDONS,
} from "./checkout-addons";
import { isApprovedPublicProductSlug } from "@/lib/public-product-catalog";

describe("checkout add-on presentation", () => {
  it("renders only products approved by the public catalog", () => {
    const addons = [
      ...Object.values(ADDONS_BY_PATH).flat(),
      ...UNIVERSAL_ADDONS,
      ...SCRIPT_BUILD_ADDONS,
    ];
    const html = renderToStaticMarkup(
      <CheckoutRailUpsells
        items={addons.map((addon) => ({
          id: addon.id,
          title: addon.title,
          priceLabel: String(addon.price),
          worthLabel: addon.worthCents ? String(addon.worthCents) : null,
          checked: false,
          icon: addon.icon,
        }))}
        onToggle={() => undefined}
      />,
    );

    expect(addons.every((addon) => isApprovedPublicProductSlug(addon.id))).toBe(true);
    expect(html).not.toContain("Quasar");
    expect(html).not.toContain("Strategy Calls");
    expect(html).not.toContain("<s");
  });
});
