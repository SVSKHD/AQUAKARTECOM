// Thumbnail-to-cart transfer: a copy of the product photo travels from the card
// to whichever cart button is on screen (header on desktop, bottom nav on
// phones), then the button gives one small acknowledgement. Transform and
// opacity only, on a fixed element outside the page flow, so nothing reflows.
// Skipped under reduced motion or when no cart button is visible.

const visible = (element) => {
  if (!element) return null;
  const rect = element.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  if (rect.bottom < 0 || rect.top > window.innerHeight) return null;
  return rect;
};

const findCartTarget = () => {
  const candidates = [
    ...document.querySelectorAll(
      'nav[aria-label="Mobile navigation"] [aria-label="Cart"], button[aria-label="Open cart"]',
    ),
  ];
  for (const element of candidates) {
    const rect = visible(element);
    if (rect) return { element, rect };
  }
  return null;
};

export function flyToCart(sourceElement, { imageSrc = "" } = {}) {
  if (typeof window === "undefined" || !sourceElement) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const from = visible(sourceElement);
  const target = findCartTarget();
  if (!from || !target) return;

  const img = sourceElement.querySelector("img");
  const ghost = document.createElement("div");
  const size = Math.min(from.width, from.height, 120);
  Object.assign(ghost.style, {
    position: "fixed",
    left: `${from.left + from.width / 2 - size / 2}px`,
    top: `${from.top + from.height / 2 - size / 2}px`,
    width: `${size}px`,
    height: `${size}px`,
    borderRadius: "14px",
    background: "var(--ak-surface-2, #f1f6f5)",
    boxShadow: "0 12px 30px -12px rgba(14,27,46,0.45)",
    pointerEvents: "none",
    zIndex: "120",
    overflow: "hidden",
    willChange: "transform, opacity",
  });
  const photo = img?.currentSrc || img?.src || imageSrc;
  if (photo) {
    const copy = document.createElement("img");
    copy.src = photo;
    copy.alt = "";
    Object.assign(copy.style, {
      width: "100%",
      height: "100%",
      objectFit: "contain",
      mixBlendMode: "multiply",
      padding: "10%",
    });
    ghost.appendChild(copy);
  }
  document.body.appendChild(ghost);

  const dx =
    target.rect.left + target.rect.width / 2 - (from.left + from.width / 2);
  const dy =
    target.rect.top + target.rect.height / 2 - (from.top + from.height / 2);
  const end = 22 / size;

  // An arc: horizontal travel eases out, vertical eases in, read as a throw.
  const flight = ghost.animate(
    [
      { transform: "translate(0,0) scale(1)", opacity: 1 },
      {
        transform: `translate(${dx * 0.55}px, ${dy * 0.3 - 40}px) scale(${(1 + end) / 2})`,
        opacity: 1,
        offset: 0.55,
      },
      {
        transform: `translate(${dx}px, ${dy}px) scale(${end})`,
        opacity: 0.4,
      },
    ],
    { duration: 560, easing: "cubic-bezier(0.32, 0.72, 0, 1)" },
  );
  const done = () => {
    ghost.remove();
    target.element.animate(
      [
        { transform: "scale(1)" },
        { transform: "scale(1.14)" },
        { transform: "scale(1)" },
      ],
      { duration: 280, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    );
  };
  flight.onfinish = done;
  flight.oncancel = () => ghost.remove();
}
