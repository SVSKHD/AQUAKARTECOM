// next/image loader that lets Cloudinary resize blog images itself.
//
// Without it, next/image downloads the Cloudinary file and re-encodes it at
// quality 75 (Next 16 only allows the qualities listed in next.config). The
// blog banners are illustrations with small text, and that second lossy pass
// is what makes them look soft. Cloudinary resizes from the original once,
// at high quality, in the best format the browser accepts.
const UPLOAD = "/image/upload/";
const VERSION = /^v\d+$/;
// A path segment that only sets format/quality (e.g. "f_auto,q_auto") is
// replaced by ours rather than applied twice.
const FORMAT_QUALITY_ONLY = /^(?:(?:f|q)_[^,/]+)(?:,(?:f|q)_[^,/]+)*$/;

export const isCloudinaryUrl = (src) =>
  typeof src === "string" &&
  src.startsWith("https://res.cloudinary.com/") &&
  src.includes(UPLOAD);

export function cloudinaryLoader({ src, width, quality }) {
  if (!isCloudinaryUrl(src)) return src;
  const [base, rest] = src.split(UPLOAD);
  // Drop the SDK's analytics query (?_a=...); it varies and breaks caching.
  const parts = rest
    .split("?")[0]
    .split("/")
    .filter((p) => p && !FORMAT_QUALITY_ONLY.test(p));

  const ours = [
    "f_auto",
    `q_${quality && quality !== 75 ? quality : "auto:best"}`,
    "c_limit",
    `w_${width}`,
  ].join(",");

  // Resize last: after any existing chain (e.g. a logo overlay), just before
  // the version. Without a version the public id may itself contain "_", so
  // the resize goes first instead of guessing where the chain ends.
  const versionAt = parts.findIndex((p) => VERSION.test(p));
  const path =
    versionAt === -1
      ? [ours, ...parts]
      : [...parts.slice(0, versionAt), ours, ...parts.slice(versionAt)];

  return `${base}${UPLOAD}${path.join("/")}`;
}

// Spread into next/image (or LazyImage/AquaImage) props: Cloudinary images
// get the loader, anything else keeps the default optimiser.
export const blogImageProps = (src) =>
  isCloudinaryUrl(src) ? { loader: cloudinaryLoader } : {};
