import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  EyeIcon,
  PauseIcon,
  PlayIcon,
} from "@heroicons/react/24/outline";

import styles from "@/styles/knowledge.module.css";
import BlogImage from "./BlogImage";
import { BlogMeta } from "./BlogCard";
import { blogHref } from "./library";

export const SPOTLIGHT_MS = 6500;
const SWIPE_PX = 60;

// Rotating feature of the newest guides. Advances on its own (never with
// reduced motion), pauses on hover/focus or with the pause button, and can be
// swiped, stepped with the arrows, or picked from the "Up next" list.
export default function Spotlight({ cards, onPreview }) {
  const reduceMotion = useReducedMotion();
  const [active, setActive] = useState(0);
  const [hovering, setHovering] = useState(false);
  const [stopped, setStopped] = useState(false);
  // A swipe that ends over a link must not also open it.
  const dragged = useRef(false);
  const count = cards.length;
  const playing = !reduceMotion && !stopped && !hovering && count > 1;

  useEffect(() => {
    if (!playing) return undefined;
    const timer = window.setTimeout(
      () => setActive((i) => (i + 1) % count),
      SPOTLIGHT_MS,
    );
    return () => window.clearTimeout(timer);
  }, [playing, active, count]);

  const go = (i) => setActive(((i % count) + count) % count);
  const card = cards[active];
  if (!card) return null;

  return (
    <section
      className={styles.spotlight}
      aria-roledescription="carousel"
      aria-label="Featured guides"
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
      onFocus={() => setHovering(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setHovering(false);
      }}
    >
      <motion.div
        className={styles.stage}
        drag={count > 1 ? "x" : false}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.18}
        onDragStart={() => {
          dragged.current = true;
        }}
        onDragEnd={(_, info) => {
          if (info.offset.x < -SWIPE_PX) go(active + 1);
          else if (info.offset.x > SWIPE_PX) go(active - 1);
          window.setTimeout(() => {
            dragged.current = false;
          }, 0);
        }}
        onClickCapture={(e) => {
          if (dragged.current) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
      >
        {/* The banners carry their own title art, so text sits beside the
            image rather than on it. Every slide stays mounted so switching
            never waits on a download. */}
        <div className={styles.stageMedia}>
          {cards.map((c, i) => (
            <div
              key={c._id || c.slug}
              className={`${styles.slide} ${i === active ? styles.slideActive : ""}`}
              aria-hidden={i !== active}
            >
              <BlogImage
                card={c}
                priority={i === 0}
                sizes="(max-width: 1100px) 100vw, 640px"
              />
            </div>
          ))}
        </div>

        <div className={styles.stagePanel}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={card._id || card.slug}
              className={styles.stageText}
              initial={reduceMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              aria-live={playing ? "off" : "polite"}
            >
              <span className={styles.stageTopic}>{card.topicLabel}</span>
              <h2>
                <Link
                  href={blogHref(card)}
                  className={styles.stageLink}
                  draggable={false}
                >
                  {card.title}
                </Link>
              </h2>
              <p>{card.shortDescription}</p>
              <div className={styles.stageActions}>
                <Link
                  href={blogHref(card)}
                  className={styles.stageRead}
                  draggable={false}
                >
                  Read guide <ArrowRightIcon aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  className={styles.stageGhost}
                  onClick={() => onPreview(card)}
                >
                  <EyeIcon aria-hidden="true" /> Quick preview
                </button>
                <BlogMeta card={card} className={styles.stageMeta} />
              </div>
            </motion.div>
          </AnimatePresence>

          {count > 1 && (
            <div className={styles.stageControls}>
              <div
                className={styles.progress}
                role="tablist"
                aria-label="Slides"
              >
                {cards.map((c, i) => (
                  <button
                    key={c._id || c.slug}
                    type="button"
                    role="tab"
                    aria-selected={i === active}
                    aria-label={`Slide ${i + 1}: ${c.title}`}
                    onClick={() => go(i)}
                    className={styles.progressStep}
                  >
                    <span
                      key={i === active ? `on-${active}` : "off"}
                      className={
                        i < active
                          ? styles.progressDone
                          : i === active
                            ? styles.progressNow
                            : ""
                      }
                      style={{
                        animationDuration: `${SPOTLIGHT_MS}ms`,
                        animationPlayState: playing ? "running" : "paused",
                      }}
                    />
                  </button>
                ))}
              </div>
              <div className={styles.stageButtons}>
                <button
                  type="button"
                  onClick={() => setStopped((s) => !s)}
                  aria-label={stopped ? "Play slideshow" : "Pause slideshow"}
                >
                  {stopped ? <PlayIcon /> : <PauseIcon />}
                </button>
                <button
                  type="button"
                  onClick={() => go(active - 1)}
                  aria-label="Previous guide"
                >
                  <ChevronLeftIcon />
                </button>
                <button
                  type="button"
                  onClick={() => go(active + 1)}
                  aria-label="Next guide"
                >
                  <ChevronRightIcon />
                </button>
              </div>
            </div>
          )}
        </div>
      </motion.div>

      <ol className={styles.upNext} aria-label="Featured list">
        {cards.map((c, i) => (
          <li key={c._id || c.slug}>
            <Link
              href={blogHref(c)}
              className={`${styles.upNextItem} ${i === active ? styles.upNextActive : ""}`}
              onMouseEnter={() => go(i)}
              onFocus={() => go(i)}
              aria-current={i === active ? "true" : undefined}
            >
              <span className={styles.upNextIndex}>
                {String(i + 1).padStart(2, "0")}
              </span>
              <span className={styles.upNextText}>
                <span className={styles.upNextTopic}>{c.topicLabel}</span>
                <span className={styles.upNextTitle}>{c.title}</span>
              </span>
              <span className={styles.upNextThumb}>
                <BlogImage card={c} sizes="96px" size="sm" />
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
