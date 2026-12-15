import { describe, expect, it } from "vitest";

import { sitemapSource } from "./sitemapSource";

const ok = (data) => ({ status: "fulfilled", value: { data: { data } } });

describe("sitemapSource", () => {
  it("returns the list from a fulfilled response", () => {
    expect(sitemapSource(ok([{ title: "Softeners" }]))).toEqual([
      { title: "Softeners" },
    ]);
  });

  it("treats a failed request or a non-list as unavailable", () => {
    expect(
      sitemapSource({ status: "rejected", reason: new Error("down") }),
    ).toBeNull();
    expect(sitemapSource(ok({ message: "error" }))).toBeNull();
    expect(sitemapSource(undefined)).toBeNull();
  });

  it("treats an empty required list as unavailable", () => {
    expect(sitemapSource(ok([]), { required: true })).toBeNull();
    expect(sitemapSource(ok([]))).toEqual([]);
  });
});
