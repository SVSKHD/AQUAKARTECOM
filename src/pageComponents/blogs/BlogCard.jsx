import Link from "next/link";
import { ArrowRightIcon, EyeIcon } from "@heroicons/react/24/outline";

import styles from "@/styles/knowledge.module.css";
import BlogImage from "./BlogImage";
import { blogHref, formatBlogDate } from "./library";

export const BlogMeta = ({ card, className = "" }) => (
  <div className={`${styles.articleMeta} ${className}`}>
    {card.createdAt && (
      <time dateTime={card.createdAt}>{formatBlogDate(card.createdAt)}</time>
    )}
    <span>{card.readingMinutes} min read</span>
  </div>
);

// The whole card is one link (stretched over the card); the preview button
// sits above it so a link never contains a button.
export default function BlogCard({
  card,
  onPreview,
  sizes,
  className = "",
  showTopic = true,
}) {
  return (
    <article className={`${styles.card} ${className}`}>
      <div className={styles.cardImage}>
        <BlogImage
          card={card}
          sizes={
            sizes || "(max-width: 600px) 112px, (max-width: 1100px) 45vw, 300px"
          }
        />
      </div>
      <div className={styles.cardBody}>
        {/* Below the image: the banners have a logo in that corner. */}
        {showTopic && (
          <span className={styles.cardTopic}>{card.topicLabel}</span>
        )}
        <h3>
          <Link href={blogHref(card)} className={styles.cardLink}>
            {card.title}
          </Link>
        </h3>
        <p>{card.shortDescription}</p>
        <div className={styles.cardFoot}>
          <BlogMeta card={card} />
          <span className={styles.readCue} aria-hidden="true">
            Read
            <ArrowRightIcon />
          </span>
        </div>
      </div>
      {onPreview && (
        <button
          type="button"
          className={styles.previewButton}
          onClick={() => onPreview(card)}
          aria-label={`Quick preview: ${card.title}`}
        >
          <EyeIcon aria-hidden="true" />
          <span>Preview</span>
        </button>
      )}
    </article>
  );
}
