// @vitest-environment node
import { describe, expect, it } from "vitest";

// Published blog posts link to /products and /categories/<title>; both
// 404ed. These redirects keep those links (and their search value) working.
describe("legacy blog link redirects", () => {
  it("sends /products to the shop and /categories/:title to the category page", async () => {
    // Vitest sets MODE=test; the config only accepts dev or prod.
    process.env.MODE = "prod";
    const { default: nextConfig } = await import("../../next.config.mjs");
    const config =
      typeof nextConfig === "function"
        ? await nextConfig("phase-production-build", {})
        : nextConfig;
    const redirects = await config.redirects();
    expect(redirects).toEqual(
      expect.arrayContaining([
        { source: "/aqua", destination: "/", permanent: true },
        { source: "/products", destination: "/shop", permanent: true },
        {
          source: "/categories/:title",
          destination: "/category/:title",
          permanent: true,
        },
      ]),
    );
  });
});
