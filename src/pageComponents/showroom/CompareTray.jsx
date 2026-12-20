import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, X } from "lucide-react";
import LazyImage from "@/components/image/LazyImage";
import { MAX_COMPARE_ITEMS } from "@/store/reducers/compareDataReducer";
import { displayTitle, photosOf } from "./catalog";

const EASE = [0.32, 0.72, 0, 1];

// Appears only while something is being compared. The page reserves the same
// height at its foot (see ShowroomPage) so the tray never covers a card's
// buttons, and it sits above the phone bottom navigation.
const CompareTray = ({ items, onRemove }) => (
  <AnimatePresence>
    {items.length ? (
      <motion.div
        key="compare-tray"
        initial={{ y: 24, opacity: 0 }}
        animate={{
          y: 0,
          opacity: 1,
          transition: { duration: 0.32, ease: EASE },
        }}
        exit={{
          y: 24,
          opacity: 0,
          transition: { duration: 0.2, ease: [0.4, 0, 1, 1] },
        }}
        className="pointer-events-none fixed inset-x-0 bottom-[calc(76px+env(safe-area-inset-bottom))] z-[60] flex justify-center px-3 sm:bottom-5"
      >
        <section
          aria-label="Compare"
          className="pointer-events-auto flex w-full max-w-xl items-center gap-3 rounded-[18px] bg-[var(--aq-navy)] py-2 pl-3 pr-2 text-white shadow-[0_18px_40px_-18px_rgba(14,27,46,0.6)]"
        >
          <ul className="flex min-w-0 flex-1 items-center gap-1.5">
            <AnimatePresence initial={false} mode="popLayout">
              {items.map((item) => (
                <motion.li
                  key={item._id}
                  layout
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={{ type: "spring", stiffness: 520, damping: 38 }}
                  className="relative"
                >
                  <span className="relative block h-11 w-11 overflow-hidden rounded-[10px] bg-[var(--aq-frame)]">
                    <LazyImage
                      src={photosOf(item)[0]}
                      alt=""
                      fill
                      sizes="44px"
                      className="absolute inset-0"
                      imgClassName="object-contain p-1 mix-blend-multiply"
                    />
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemove(item._id)}
                    aria-label={`Remove ${displayTitle(item)} from compare`}
                    className="absolute -right-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full bg-white text-[var(--aq-navy)] shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)]"
                  >
                    <X size={12} strokeWidth={2.4} />
                  </button>
                </motion.li>
              ))}
            </AnimatePresence>
            <li className="ml-1 hidden text-[12px] text-white/70 sm:block">
              {items.length} of {MAX_COMPARE_ITEMS}
            </li>
          </ul>
          <Link
            href="/compare"
            className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-white px-4 text-[13px] font-semibold text-[var(--aq-navy)] transition hover:bg-[var(--aq-ivory)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--aq-navy)]"
          >
            Compare{items.length > 1 ? ` ${items.length}` : ""}
            <ArrowRight size={15} />
          </Link>
        </section>
      </motion.div>
    ) : null}
  </AnimatePresence>
);

export default CompareTray;
