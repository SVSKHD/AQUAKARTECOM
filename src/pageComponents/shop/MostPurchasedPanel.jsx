import Link from "next/link";
import { motion } from "framer-motion";
import { CalendarCheck, ReceiptText, TrendingUp } from "lucide-react";
import useCurrency from "@/utils/currency";
import { relativeTime } from "@/utils/demandFeed";
import { formatInvoiceDate } from "./mostPurchased";

const EASE_OUT = [0.22, 1, 0.36, 1];

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

const RowLink = ({ href, children, className }) =>
  href ? (
    <Link
      href={href}
      className={`${className} focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500`}
    >
      {children}
    </Link>
  ) : (
    <div className={className}>{children}</div>
  );

const Thumb = ({ photo, size = "h-12 w-12" }) =>
  photo ? (
    <img
      src={photo}
      alt=""
      loading="lazy"
      className={`${size} shrink-0 rounded-xl border border-slate-100 bg-slate-50 object-contain`}
    />
  ) : (
    <span
      aria-hidden="true"
      className={`${size} shrink-0 rounded-xl border border-slate-100 bg-slate-50`}
    />
  );

// The bar's length is the product's orders relative to the #1 product, so the
// ranking reads at a glance. It grows once on arrival (transform only).
const ShareBar = ({ share, index }) => (
  <span className="mt-2 block h-1 overflow-hidden rounded-full bg-slate-100">
    <motion.span
      className="block h-full origin-left rounded-full bg-emerald-500"
      initial={{ scaleX: 0 }}
      animate={{ scaleX: Math.max(share, 0.04) }}
      transition={{ duration: 0.5, delay: 0.05 * index, ease: EASE_OUT }}
    />
  </span>
);

const LoadingRows = ({ count = 4 }) => (
  <div aria-hidden="true" className="space-y-3">
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className="flex items-center gap-3">
        <div className="aqua-shimmer-block h-12 w-12 rounded-xl" />
        <div className="flex-1 space-y-2">
          <div className="aqua-shimmer-block h-3 w-4/5 rounded-full" />
          <div className="aqua-shimmer-block h-2.5 w-1/2 rounded-full" />
        </div>
      </div>
    ))}
  </div>
);

// Desktop: a ranked column beside the products. Phones and tablets: the same
// ranking as a swipeable row of cards above the products.
export default function MostPurchasedPanel({
  status,
  days = 90,
  rows = [],
  invoices = [],
  variant = "column",
  now,
}) {
  const { formatCurrencyINR } = useCurrency;
  if (status === "empty" || (status === "ready" && !rows.length)) return null;

  if (variant === "rail") {
    return (
      <section aria-labelledby="most-purchased-rail" className="mb-5">
        <h2
          id="most-purchased-rail"
          className="mb-2 flex items-center gap-1.5 px-1 text-sm font-black text-slate-950"
        >
          <TrendingUp size={15} className="text-emerald-700" aria-hidden />
          Most purchased
          <span className="font-semibold text-slate-500">
            · last {days} days
          </span>
        </h2>
        {status === "loading" ? (
          <div className="aqua-shimmer-block h-[118px] rounded-2xl" />
        ) : (
          <ol className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-2 [scrollbar-width:none]">
            {rows.map((row) => (
              <li key={row.key} className="w-[260px] shrink-0 snap-start">
                <RowLink
                  href={row.href}
                  className="flex h-full gap-3 rounded-2xl border border-slate-200 bg-white p-3 transition active:scale-[0.98]"
                >
                  <span className="relative">
                    <Thumb photo={row.photo} size="h-14 w-14" />
                    <span className="absolute -left-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-slate-950 px-1 text-[10px] font-black text-white">
                      {row.rank}
                    </span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-xs font-black leading-snug text-slate-950">
                      {row.title}
                    </span>
                    <span className="mt-1 block text-[11px] font-bold text-emerald-800">
                      {plural(row.orders, "order")} ·{" "}
                      {plural(row.units, "unit")}
                    </span>
                    {row.lastPurchasedAt ? (
                      <span className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                        <CalendarCheck size={11} aria-hidden />
                        Last invoice {formatInvoiceDate(row.lastPurchasedAt)}
                      </span>
                    ) : null}
                  </span>
                </RowLink>
              </li>
            ))}
          </ol>
        )}
      </section>
    );
  }

  return (
    <div className="rounded-[1.75rem] border border-slate-200 bg-white p-4">
      <section aria-labelledby="most-purchased-column">
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-slate-200/70 pb-4">
          <div>
            <h2
              id="most-purchased-column"
              className="flex items-center gap-1.5 text-lg font-black tracking-[-0.04em] text-slate-950"
            >
              <TrendingUp size={17} className="text-emerald-700" aria-hidden />
              Most purchased
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Ranked by orders over the last {days} days
            </p>
          </div>
        </div>

        {status === "loading" ? (
          <LoadingRows />
        ) : (
          <ol className="space-y-1">
            {rows.map((row, index) => (
              <li key={row.key}>
                <RowLink
                  href={row.href}
                  className="group flex gap-3 rounded-2xl p-2 transition hover:bg-slate-50"
                >
                  <span className="w-4 shrink-0 pt-1 text-xs font-black tabular-nums text-slate-400">
                    {row.rank}
                  </span>
                  <Thumb photo={row.photo} />
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-xs font-black leading-snug text-slate-950 group-hover:text-emerald-800">
                      {row.title}
                    </span>
                    <span className="mt-1 flex flex-wrap items-baseline gap-x-2 text-[11px]">
                      <span className="font-bold text-emerald-800">
                        {plural(row.orders, "order")}
                      </span>
                      <span className="text-slate-500">
                        {plural(row.units, "unit")}
                      </span>
                      {row.price ? (
                        <span className="ml-auto font-black text-slate-950">
                          {formatCurrencyINR(row.price)}
                        </span>
                      ) : null}
                    </span>
                    {row.lastPurchasedAt ? (
                      <span className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                        <CalendarCheck size={11} aria-hidden />
                        Last invoice{" "}
                        <time dateTime={row.lastPurchasedAt}>
                          {formatInvoiceDate(row.lastPurchasedAt)}
                        </time>
                      </span>
                    ) : null}
                    <ShareBar share={row.share} index={index} />
                  </span>
                </RowLink>
              </li>
            ))}
          </ol>
        )}
      </section>

      {status === "ready" && invoices.length ? (
        <section
          aria-labelledby="latest-invoices"
          className="mt-4 border-t border-slate-200/70 pt-4"
        >
          <h3
            id="latest-invoices"
            className="flex items-center gap-1.5 text-sm font-black text-slate-950"
          >
            <ReceiptText size={15} className="text-emerald-700" aria-hidden />
            Latest invoices
          </h3>
          <ol className="mt-3 space-y-3 border-l border-slate-200 pl-4">
            {invoices.map((item) => (
              <li key={item.key} className="relative">
                <span
                  aria-hidden="true"
                  className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500"
                />
                <span className="block text-[11px] font-black text-slate-950">
                  {item.date}
                  {now ? (
                    <span className="font-semibold text-slate-400">
                      {" "}
                      · {relativeTime(item.dateIso, now)}
                    </span>
                  ) : null}
                </span>
                <RowLink
                  href={item.href}
                  className="mt-0.5 block text-xs leading-snug text-slate-600 hover:text-emerald-800"
                >
                  {item.quantity > 1 ? `${item.quantity} × ` : ""}
                  {item.title}
                  {item.area ? ` · ${item.area}` : ""}
                </RowLink>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </div>
  );
}
