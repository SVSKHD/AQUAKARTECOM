import { beforeEach, describe, expect, it, vi } from "vitest";
import { rememberCampaign, withCampaign } from "./campaignTag";
import { reelRedirects } from "./reelLinks.mjs";

const visit = (path) => window.history.replaceState({}, "", path);
const TAG =
  "utm_source=threads&utm_medium=reel&utm_campaign=reels&utm_content=0102a";

describe("campaign tag", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    visit("/");
  });

  it("follows the visitor to a later page", () => {
    visit(`/shop?${TAG}`);
    rememberCampaign();
    visit("/product/x?size=25");
    rememberCampaign();
    const url = new URL(withCampaign(window.location.href));
    expect(url.pathname + url.search).toBe(`/product/x?size=25&${TAG}`);
  });

  it("leaves other visits and already tagged pages alone", () => {
    expect(withCampaign("https://aquakart.co.in/shop")).toBe(
      "https://aquakart.co.in/shop",
    );
    visit(`/shop?${TAG}`);
    rememberCampaign();
    const other = "https://aquakart.co.in/shop?utm_source=google";
    expect(withCampaign(other)).toBe(other);
  });

  it("works when storage is blocked", () => {
    const get = vi
      .spyOn(Storage.prototype, "getItem")
      .mockImplementation(() => {
        throw new Error("blocked");
      });
    expect(withCampaign("https://aquakart.co.in/shop")).toBe(
      "https://aquakart.co.in/shop",
    );
    get.mockRestore();
  });
});

describe("reel links", () => {
  it("go to the shop, are temporary, and end with the untagged fallback", () => {
    for (const rule of reelRedirects) {
      expect(rule.permanent).toBe(false);
      expect(rule.destination).toMatch(
        /^\/shop\?utm_source=\w+&utm_medium=reel&utm_campaign=reels&utm_content=:code$/,
      );
    }
    expect(reelRedirects.at(-1).has).toBeUndefined();
    expect(reelRedirects.filter((rule) => rule.has)).toHaveLength(2);
  });
});
