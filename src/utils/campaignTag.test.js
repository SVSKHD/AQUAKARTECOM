import { beforeEach, describe, expect, it, vi } from "vitest";
import { rememberCampaign, withCampaign } from "./campaignTag";
import { reelRedirects } from "./reelLinks.mjs";

const visit = (path) => window.history.replaceState({}, "", path);
const TAG =
  "utm_source=threads&utm_medium=reel&utm_campaign=aquakart-20270102a";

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
  const target = (path, referer = "") => {
    for (const rule of reelRedirects) {
      const [pattern, group] = rule.source.split(":code");
      const hit = path.match(new RegExp(`^${pattern}${group}$`));
      if (!hit) continue;
      if (rule.has && !new RegExp(`^${rule.has[0].value}$`).test(referer))
        continue;
      expect(rule.permanent).toBe(false);
      return rule.destination.replace(":code", hit[1]);
    }
    return null;
  };
  const shop = (source) =>
    `/shop?utm_source=${source}&utm_medium=reel&utm_campaign=aquakart-20270102a`;

  it("give each platform its own source and the reel its own campaign", () => {
    expect(target("/r/i/270102a")).toBe(shop("instagram"));
    expect(target("/r/t/270102a")).toBe(shop("threads"));
    expect(target("/r/y/270102a")).toBe(shop("youtube"));
  });

  it("fall back to the referrer, then to a neutral source", () => {
    expect(target("/r/270102a", "https://l.threads.com/")).toBe(
      shop("threads"),
    );
    expect(target("/r/270102a", "https://l.instagram.com/")).toBe(
      shop("instagram"),
    );
    expect(target("/r/270102a")).toBe(shop("reel_link"));
  });

  it("ignore codes without a year and unknown platforms", () => {
    expect(target("/r/0102a")).toBeNull();
    expect(target("/r/i/270102d")).toBeNull();
    expect(target("/r/x/270102a")).toBeNull();
  });
});
