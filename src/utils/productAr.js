// AR data and device rules for product pages. The API sends `product.ar` only
// for models staff approved and switched on; everything else has no AR.

const ASSET_HOST = "res.cloudinary.com";
const PLACEMENTS = ["wall", "floor", "counter", "under_counter"];

const assetUrl = (value) => {
  try {
    const url = new URL(String(value));
    return url.protocol === "https:" && url.hostname === ASSET_HOST
      ? url.href
      : "";
  } catch {
    return "";
  }
};

/** Checked AR data of a product, or null when it can't be shown. */
export function productAr(product) {
  const ar = product?.ar;
  const glb = assetUrl(ar?.glb?.url);
  if (!glb || !PLACEMENTS.includes(ar.placement)) return null;
  const { width, depth, height } = ar.dimensionsMm || {};
  if (![width, depth, height].every((n) => Number(n) > 0)) return null;
  return {
    glb,
    usdz: assetUrl(ar.usdz?.url),
    poster: assetUrl(ar.posterUrl),
    placement: ar.placement,
    dimensions: {
      width: Number(width),
      depth: Number(depth),
      height: Number(height),
    },
  };
}

/** 890 -> "89 cm", 1336 -> "133.6 cm" */
export const cm = (mm) => `${Math.round(mm) / 10} cm`;

export const PLACEMENT_COPY = {
  wall: {
    where: "on your wall",
    scan: "Point your phone at the wall and move it slowly from side to side.",
    note: "A plain, brightly lit wall can be hard to detect. Aim at an edge, a switch or a tile joint.",
  },
  floor: {
    where: "on your floor",
    scan: "Point your phone at the floor and move it slowly from side to side.",
    note: "Shiny or dark floors are harder to detect. More light helps.",
  },
  counter: {
    where: "on your counter",
    scan: "Point your phone at the countertop and move it slowly from side to side.",
    note: "Glossy stone can be hard to detect. More light helps.",
  },
  under_counter: {
    where: "under your counter",
    scan: "Open the cabinet and point your phone at its base, moving slowly.",
    note: "Dark cabinets are hard to detect. Switch on a light, or place it on the floor in front first.",
  },
};

// iOS opens AR Quick Look from a link; that must happen directly in the tap,
// so it doesn't wait for the 3D viewer to download. Same rule as model-viewer:
// Safari reports support, and these browsers support it without saying so.
export function canUseQuickLook() {
  if (typeof document === "undefined") return false;
  const ua = navigator.userAgent || "";
  const ios =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (!ios) return false;
  if (window.webkit?.messageHandlers)
    return /CriOS\/|EdgiOS\/|FxiOS\/|GSA\/|DuckDuckGo\//.test(ua);
  const link = document.createElement("a");
  return Boolean(link.relList?.supports?.("ar"));
}

/** Opens AR Quick Look at the product's real size (no pinch scaling). */
export function openQuickLook(usdz) {
  const link = document.createElement("a");
  link.rel = "ar";
  // Quick Look only opens from a link whose first child is an image.
  link.appendChild(document.createElement("img"));
  link.href = `${usdz}#allowsContentScaling=0`;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export const isPhoneOrTablet = () =>
  typeof navigator !== "undefined" &&
  (/Android|iPad|iPhone|iPod/.test(navigator.userAgent || "") ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
