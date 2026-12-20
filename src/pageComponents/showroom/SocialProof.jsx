import Link from "next/link";
import { motion } from "framer-motion";
import LazyImage from "@/components/image/LazyImage";
import { relativeDay } from "./catalog";

// Customer-facing reading of the public demand feed: what homes choose most,
// and where Aquakart installed recently (area and day only, never a person).

const Row = ({ row, children }) => {
  const body = (
    <>
      <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-[10px] bg-[var(--aq-frame)]">
        {row.photo ? (
          <LazyImage
            src={row.photo}
            alt=""
            fill
            sizes="48px"
            className="absolute inset-0"
            imgClassName="object-contain p-1 mix-blend-multiply"
          />
        ) : (
          <span
            aria-hidden="true"
            className="grid h-full w-full place-items-center font-[family-name:var(--font-bricolage)] text-[15px] font-semibold text-[var(--aq-teal-ink)]"
          >
            {row.title.charAt(0)}
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-semibold text-[var(--aq-navy)]">
          {row.title}
        </span>
        <span className="block truncate text-[12px] text-[var(--aq-ink-2)]">
          {children}
        </span>
      </span>
    </>
  );
  return row.href ? (
    <Link
      href={row.href}
      className="flex items-center gap-3 rounded-[12px] p-1.5 transition-colors hover:bg-[var(--aq-frame)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)]"
    >
      {body}
    </Link>
  ) : (
    <div className="flex items-center gap-3 p-1.5">{body}</div>
  );
};

const placeholder = (count) =>
  Array.from({ length: count }).map((_, index) => (
    <div key={index} className="flex items-center gap-3 p-1.5">
      <span className="aqua-shimmer-block h-12 w-12 rounded-[10px]" />
      <span className="flex-1 space-y-1.5">
        <span className="aqua-shimmer-block block h-3 w-3/4 rounded" />
        <span className="aqua-shimmer-block block h-3 w-1/2 rounded" />
      </span>
    </div>
  ));

export const MostChosen = ({ status, rows, days, limit = 4 }) => {
  if (status === "empty") return null;
  return (
    <section
      aria-labelledby="aq-most-chosen"
      className="min-w-0 rounded-[18px] bg-[var(--aq-paper)] p-3 sm:p-4"
    >
      <h2
        id="aq-most-chosen"
        className="text-[13px] font-semibold text-[var(--aq-navy)]"
      >
        Most chosen by our customers
        <span className="font-normal text-[var(--aq-ink-2)]">
          {" "}
          · last {days} days
        </span>
      </h2>
      <ol className="-mx-1 mt-2 flex snap-x gap-1 overflow-x-auto px-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-x-3 sm:gap-y-0.5 sm:overflow-visible sm:px-0">
        {status === "loading"
          ? placeholder(limit)
          : rows.slice(0, limit).map((row, index) => (
              <motion.li
                key={row.key}
                className="w-[78%] shrink-0 snap-start sm:w-auto"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.3,
                  delay: index * 0.04,
                  ease: [0.22, 1, 0.36, 1],
                }}
              >
                <Row row={row}>
                  {row.orders === 1
                    ? "Chosen once"
                    : `Chosen ${row.orders} times`}
                  {row.price ? null : " · service"}
                </Row>
              </motion.li>
            ))}
      </ol>
    </section>
  );
};

export const RecentlyInstalled = ({ status, rows, now }) => {
  if (status !== "ready" || !rows.length) return null;
  return (
    <section aria-labelledby="aq-recent" className="min-w-0">
      <h2
        id="aq-recent"
        className="text-[13px] font-semibold text-[var(--aq-navy)]"
      >
        Recent orders across Hyderabad
      </h2>
      <ul className="mt-2 grid gap-0.5 sm:grid-cols-2">
        {rows.map((row) => {
          const when = relativeDay(row.dateIso, now) || row.date;
          return (
            <li key={row.key}>
              <Row row={row}>
                {[row.area ? `in ${row.area}` : "", when]
                  .filter(Boolean)
                  .join(" · ")}
              </Row>
            </li>
          );
        })}
      </ul>
    </section>
  );
};
