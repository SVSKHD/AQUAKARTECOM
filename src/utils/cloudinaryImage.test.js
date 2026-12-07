import { describe, expect, it } from "vitest";
import {
  blogImageProps,
  cloudinaryLoader,
  isCloudinaryUrl,
} from "./cloudinaryImage";

const BASE = "https://res.cloudinary.com/aquakartproducts/image/upload/";

describe("cloudinaryLoader", () => {
  it("resizes a plain versioned upload once, at high quality", () => {
    expect(
      cloudinaryLoader({
        src: `${BASE}v1796632561/Blogs/mcp_14b8.webp`,
        width: 828,
      }),
    ).toBe(
      `${BASE}f_auto,q_auto:best,c_limit,w_828/v1796632561/Blogs/mcp_14b8.webp`,
    );
  });

  it("keeps an existing overlay chain, drops its f/q step and the ?_a param", () => {
    const src = `${BASE}c_scale,fl_relative,l_logo-white_rpvptt,w_0.18/fl_layer_apply,g_south_east,x_24,y_24/f_auto,q_auto/v1/Blogs/mcp_98c3?_a=BAMAROkS0`;
    expect(cloudinaryLoader({ src, width: 1200 })).toBe(
      `${BASE}c_scale,fl_relative,l_logo-white_rpvptt,w_0.18/fl_layer_apply,g_south_east,x_24,y_24/f_auto,q_auto:best,c_limit,w_1200/v1/Blogs/mcp_98c3`,
    );
  });

  it("puts the resize first when there is no version", () => {
    expect(
      cloudinaryLoader({ src: `${BASE}Blogs/mcp_ab_cd.jpg`, width: 640 }),
    ).toBe(`${BASE}f_auto,q_auto:best,c_limit,w_640/Blogs/mcp_ab_cd.jpg`);
  });

  it("honours an explicit quality other than the default 75", () => {
    expect(
      cloudinaryLoader({ src: `${BASE}v1/a.jpg`, width: 96, quality: 90 }),
    ).toBe(`${BASE}f_auto,q_90,c_limit,w_96/v1/a.jpg`);
  });

  it("leaves other hosts alone", () => {
    expect(cloudinaryLoader({ src: "/logo.png", width: 64 })).toBe("/logo.png");
    expect(isCloudinaryUrl("https://example.com/image/upload/x.jpg")).toBe(
      false,
    );
    expect(blogImageProps("/logo.png")).toEqual({});
    expect(blogImageProps(`${BASE}v1/a.jpg`).loader).toBe(cloudinaryLoader);
  });
});
