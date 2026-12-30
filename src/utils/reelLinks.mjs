// Short links written in reel texts. The code is the reel's own date and time:
// 270102a is the 6 AM reel of 2 January 2027 (year, month, day, then a, b or c
// for 6 AM, 12 PM, 6 PM), so a campaign name is never used twice.
// Each platform has its own link to the same reel and the same video:
//   /r/i/270102a Instagram, /r/t/270102a Threads, /r/y/270102a YouTube.
// They open the shop: the home page (App Router) is not measured by Google
// Analytics.
const CODE = ":code(\\d{6}[abc])";
const to = (source) =>
  `/shop?utm_source=${source}&utm_medium=reel&utm_campaign=aquakart-20:code`;
const from = (site) => [
  { type: "header", key: "referer", value: `.*${site}.*` },
];
const PLATFORMS = { i: "instagram", t: "threads", y: "youtube" };

// Temporary (307): a browser must not remember an old answer.
export const reelRedirects = [
  ...Object.entries(PLATFORMS).map(([letter, site]) => ({
    source: `/r/${letter}/${CODE}`,
    destination: to(site),
    permanent: false,
  })),
  // Without a letter the referrer decides, where the app sends one.
  ...["threads", "instagram", "youtube"].map((site) => ({
    source: `/r/${CODE}`,
    has: from(site),
    destination: to(site),
    permanent: false,
  })),
  // No referrer: typed by hand, or an in-app browser that hides it.
  { source: `/r/${CODE}`, destination: to("reel_link"), permanent: false },
];
