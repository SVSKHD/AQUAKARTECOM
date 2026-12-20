import { useEffect, useRef } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRightIcon,
  CheckCircleIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";

import styles from "@/styles/knowledge.module.css";
import BlogImage from "./BlogImage";
import { BlogMeta } from "./BlogCard";
import { blogHref } from "./library";
import { lockScroll } from "@/utils/scrollLock";

// Side panel (bottom sheet on phones) with a guide's summary and key points.
// Esc closes, ←/→ step through the list it was opened from, focus moves into
// the panel and returns to the opener on close.
export default function QuickView({ cards, index, onIndex, onClose }) {
  const reduceMotion = useReducedMotion();
  const panel = useRef(null);
  const opener = useRef(null);
  const open = index !== null && index >= 0 && index < cards.length;
  const card = open ? cards[index] : null;

  useEffect(() => {
    if (!open) return undefined;
    opener.current = document.activeElement;
    // Shared lock: the page behind keeps its exact scroll position.
    const unlock = lockScroll(panel.current, { inertApp: false });
    panel.current?.focus({ preventScroll: true });
    return () => {
      unlock();
      opener.current?.focus?.({ preventScroll: true });
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight" && index < cards.length - 1)
        onIndex(index + 1);
      else if (e.key === "ArrowLeft" && index > 0) onIndex(index - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, index, cards.length, onClose, onIndex]);

  const fade = reduceMotion
    ? {}
    : { initial: { opacity: 0 }, exit: { opacity: 0 } };

  return (
    <AnimatePresence>
      {card && (
        <motion.div
          className={styles.quickRoot}
          {...fade}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.2 }}
        >
          <div
            className={styles.quickBackdrop}
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-labelledby="quick-title"
            tabIndex={-1}
            className={styles.quickPanel}
            initial={reduceMotion ? false : { x: 40, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={reduceMotion ? undefined : { x: 40, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className={styles.quickTop}>
              <span>
                {index + 1} of {cards.length}
              </span>
              <div>
                <button
                  type="button"
                  onClick={() => onIndex(index - 1)}
                  disabled={index === 0}
                  aria-label="Previous guide"
                >
                  <ChevronLeftIcon />
                </button>
                <button
                  type="button"
                  onClick={() => onIndex(index + 1)}
                  disabled={index === cards.length - 1}
                  aria-label="Next guide"
                >
                  <ChevronRightIcon />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close preview"
                >
                  <XMarkIcon />
                </button>
              </div>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={card._id || card.slug}
                className={styles.quickBody}
                initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
              >
                <div className={styles.quickImage}>
                  <BlogImage
                    card={card}
                    sizes="(max-width: 640px) 100vw, 480px"
                    priority
                  />
                </div>
                <span className={styles.quickTopic}>{card.topicLabel}</span>
                <h2 id="quick-title">{card.title}</h2>
                <BlogMeta card={card} />
                <p className={styles.quickSummary}>{card.summary}</p>
                {card.highlights?.length > 0 && (
                  <>
                    <h3>Key points</h3>
                    <ul className={styles.quickPoints}>
                      {card.highlights.map((point) => (
                        <li key={point}>
                          <CheckCircleIcon aria-hidden="true" />
                          {point}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </motion.div>
            </AnimatePresence>

            <div className={styles.quickFooter}>
              <Link href={blogHref(card)} className={styles.quickRead}>
                Read the full guide <ArrowRightIcon aria-hidden="true" />
              </Link>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
