import Image from "next/image";
import React, { useState } from "react";
import { FALLBACK_IMAGE } from "@/constants/images";

/**
 * LazyImage
 * - Always renders the <img> so it is in the server HTML (crawlers see
 *   listing images); next/image's native loading="lazy" defers the download
 *   of images below the fold.
 * - Use `fill` OR provide `width` & `height`.
 * - Use `priority` ONLY for the single above-the-fold LCP image.
 * - Shows a shimmer on the wrapper until the image has loaded, then fades the
 *   image in. Pass `blurDataURL` to use a blur placeholder instead.
 */
export default function LazyImage({
  src,
  alt,
  className = "",
  imgClassName = "",
  fill = false,
  width,
  height,
  sizes,
  priority = false,
  quality = 75,
  blurDataURL,
  onError,
  // Optional next/image loader (e.g. cloudinaryLoader). Not used for the
  // fallback image, which is a local file.
  loader,
}) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  // A new src gets a fresh attempt (and shimmer) even if the previous one failed
  // (adjusted during render rather than in an effect).
  const [attemptedSrc, setAttemptedSrc] = useState(src);
  if (attemptedSrc !== src) {
    setAttemptedSrc(src);
    setFailed(false);
    setLoaded(false);
  }

  const safeSrc = !src || failed ? FALLBACK_IMAGE : src;

  const wrapperClassName = [className, loaded ? "" : "aqua-image-shimmer"]
    .filter(Boolean)
    .join(" ");

  const image = (
    <Image
      src={safeSrc}
      loader={loader && safeSrc === src ? loader : undefined}
      alt={alt || ""}
      fill={fill}
      width={!fill ? width : undefined}
      height={!fill ? height : undefined}
      sizes={sizes}
      priority={priority}
      fetchPriority={priority ? "high" : undefined}
      quality={quality}
      placeholder={blurDataURL ? "blur" : "empty"}
      blurDataURL={blurDataURL}
      className={`${imgClassName} aqua-image-fade${loaded ? " is-loaded" : ""}`}
      onLoad={() => setLoaded(true)}
      onError={(e) => {
        setFailed(true);
        onError?.(e);
      }}
    />
  );

  return (
    <div className={wrapperClassName} aria-busy={!loaded}>
      {image}
    </div>
  );
}
