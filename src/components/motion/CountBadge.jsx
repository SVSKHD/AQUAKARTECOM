import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

// A count badge that pops once when its number changes, instead of moving
// all the time. Under reduced motion it simply updates.
export default function CountBadge({
  count,
  max = 99,
  className = "",
  ...rest
}) {
  const reduced = useReducedMotion();
  const label = count > max ? `${max}+` : count;
  return (
    <AnimatePresence initial={false}>
      {count > 0 ? (
        <motion.span
          key="badge"
          initial={reduced ? false : { scale: 0 }}
          animate={{ scale: 1 }}
          exit={
            reduced
              ? { opacity: 0 }
              : { scale: 0, transition: { duration: 0.14 } }
          }
          transition={{ type: "spring", stiffness: 520, damping: 24 }}
          className={className}
          {...rest}
        >
          <motion.span
            key={count}
            initial={reduced ? false : { scale: 1.45, y: -1 }}
            animate={{ scale: 1, y: 0 }}
            transition={{
              type: "spring",
              stiffness: 600,
              damping: 18,
              mass: 0.6,
            }}
            className="block tabular-nums"
          >
            {label}
          </motion.span>
        </motion.span>
      ) : null}
    </AnimatePresence>
  );
}
