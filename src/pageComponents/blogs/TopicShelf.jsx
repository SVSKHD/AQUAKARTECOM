import { useEffect, useRef, useState } from "react";
import {
  ArrowRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "@heroicons/react/24/outline";

import styles from "@/styles/knowledge.module.css";
import BlogCard from "./BlogCard";

export const SHELF_LIMIT = 10;

// One topic as a horizontal, snap-scrolling row. Arrow buttons page through
// it and switch off at either end; "See all" opens the topic as a grid.
export default function TopicShelf({ topic, cards, onSeeAll, onPreview }) {
  const track = useRef(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  const shown = cards.slice(0, SHELF_LIMIT);
  const more = cards.length - shown.length;

  useEffect(() => {
    const el = track.current;
    if (!el) return undefined;
    const update = () =>
      setEdges({
        start: el.scrollLeft <= 4,
        end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4,
      });
    const frame = window.requestAnimationFrame(update);
    el.addEventListener("scroll", update, { passive: true });
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    observer?.observe(el);
    return () => {
      window.cancelAnimationFrame(frame);
      el.removeEventListener("scroll", update);
      observer?.disconnect();
    };
  }, [cards]);

  const page = (direction) => {
    const el = track.current;
    if (!el) return;
    el.scrollBy({
      left: direction * el.clientWidth * 0.85,
      behavior: "smooth",
    });
  };

  const headingId = `shelf-${topic.key}`;

  return (
    <section className={styles.shelf} aria-labelledby={headingId}>
      <div className={styles.shelfHead}>
        <h2 id={headingId}>
          {topic.label}
          <span>{topic.count}</span>
        </h2>
        <div className={styles.shelfNav}>
          <button
            type="button"
            className={styles.seeAll}
            onClick={() => onSeeAll(topic.key)}
          >
            See all <ArrowRightIcon aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => page(-1)}
            disabled={edges.start}
            aria-label={`Scroll ${topic.label} back`}
          >
            <ChevronLeftIcon />
          </button>
          <button
            type="button"
            onClick={() => page(1)}
            disabled={edges.end}
            aria-label={`Scroll ${topic.label} forward`}
          >
            <ChevronRightIcon />
          </button>
        </div>
      </div>
      <div ref={track} className={styles.shelfTrack}>
        {shown.map((card) => (
          <BlogCard
            key={card._id || card.slug}
            card={card}
            onPreview={onPreview}
            className={styles.shelfCard}
            showTopic={false}
            sizes="(max-width: 600px) 78vw, 300px"
          />
        ))}
        {more > 0 && (
          <button
            type="button"
            className={styles.shelfMore}
            aria-label={`See ${more} more in ${topic.label}`}
            onClick={() => onSeeAll(topic.key)}
          >
            <strong>+{more}</strong>
            <span>more in {topic.label}</span>
            <ArrowRightIcon aria-hidden="true" />
          </button>
        )}
      </div>
    </section>
  );
}
