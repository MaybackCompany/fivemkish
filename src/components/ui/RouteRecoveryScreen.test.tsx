import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RouteRecoveryScreen } from "./RouteRecoveryScreen";

describe("RouteRecoveryScreen", () => {
  it("keeps missing-route and recoverable-error actions distinct", () => {
    const missing = renderToStaticMarkup(<RouteRecoveryScreen kind="not-found" />);
    const error = renderToStaticMarkup(
      <RouteRecoveryScreen kind="error" onRetry={() => undefined} />,
    );

    expect(missing).toContain("404");
    expect(missing).toContain("Page not found");
    expect(missing).toContain("View membership");
    expect(error).toContain("ERR");
    expect(error).toContain("Something went wrong");
    expect(error).toContain("Try again");
    expect(error).not.toContain("Your account and progress are safe");
  });
});
