// Short links spoken and written in reels: aquakart.co.in/r/0102a is the
// 6 AM reel of 2 January (month, day, then a, b or c for 6 AM, 12 PM, 6 PM).
// Instagram and Threads share one caption, so the referrer tells them apart;
// YouTube has its own text and its own address (/r/y/0102a). They open the
// shop: the home page (App Router) is not measured by Google Analytics.
const CODE = ":code(\\d{4}[abc])";
const to = (source) =>
  `/shop?utm_source=${source}&utm_medium=reel&utm_campaign=reels&utm_content=:code`;
const from = (site) => [
  { type: "header", key: "referer", value: `.*${site}.*` },
];

// Temporary (307): browsers must not remember one platform's answer.
export const reelRedirects = [
  { source: `/r/y/${CODE}`, destination: to("youtube"), permanent: false },
  ...["threads", "instagram"].map((site) => ({
    source: `/r/${CODE}`,
    has: from(site),
    destination: to(site),
    permanent: false,
  })),
  // No referrer: typed by hand, or an in-app browser that hides it.
  { source: `/r/${CODE}`, destination: to("reel_link"), permanent: false },
];
