import LazyImage from "@/components/image/LazyImage";
import KnowledgeFallback from "@/components/images/KnowledgeFallback";
import { blogImageProps } from "@/utils/cloudinaryImage";
import styles from "@/styles/knowledge.module.css";

// Blog cover: Cloudinary resizes it (sharp, no second compression); posts
// without an image get the branded placeholder.
export default function BlogImage({ card, sizes, priority = false, size }) {
  if (!card.image) {
    return (
      <KnowledgeFallback
        size={size || (priority ? "lg" : "md")}
        label={card.topicLabel}
      />
    );
  }
  return (
    <LazyImage
      src={card.image}
      alt={card.imageAlt}
      className={styles.imageFill}
      fill
      priority={priority}
      sizes={sizes}
      imgClassName={styles.articleImage}
      {...blogImageProps(card.image)}
    />
  );
}
