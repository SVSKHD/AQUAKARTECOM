// Shared building blocks for the category, subcategory and product pages.
// They sit on the design tokens (tokens.css) and the showroom aliases, so the
// catalogue reads as one place with the shop.

import { useId, useState } from "react";
import Link from "next/link";
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useReducedMotion,
} from "framer-motion";
import { ArrowRight, ChevronDown, ChevronRight } from "lucide-react";
import LazyImage from "@/components/image/LazyImage";
import StoreProductCard from "@/components/cards/StoreProductCard";
import {
  displayTitle,
  formatINR,
  photosOf,
  pricing,
  productHref,
} from "@/pageComponents/showroom/catalog";

export const EASE = [0.22, 1, 0.36, 1];
export const SPRING = {
  type: "spring",
  stiffness: 380,
  damping: 36,
  mass: 0.9,
};

/**
 * Below-the-fold sections rise in once as they enter the viewport. Content is
 * in the server HTML either way; reduced motion shows it without movement.
 */
export const Reveal = ({
  as = "section",
  className = "",
  children,
  ...rest
}) => {
  const reduced = useReducedMotion();
  const Tag = motion[as] || motion.section;
  if (reduced) {
    const Plain = as;
    return (
      <Plain className={className} {...rest}>
        {children}
      </Plain>
    );
  }
  return (
    <Tag
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -12% 0px" }}
      transition={{ duration: 0.5, ease: EASE }}
      className={className}
      {...rest}
    >
      {children}
    </Tag>
  );
};

export const SectionHeader = ({ id, kicker, title, children, action }) => (
  <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 sm:mb-6">
    <div className="max-w-2xl">
      {kicker ? (
        <p className="text-[13px] font-medium text-[var(--aq-teal-ink)]">
          {kicker}
        </p>
      ) : null}
      <h2 id={id} className="ak-section-title mt-1">
        {title}
      </h2>
      {children ? (
        <p className="mt-2 text-[15px] leading-6 text-[var(--aq-ink-2)]">
          {children}
        </p>
      ) : null}
    </div>
    {action}
  </div>
);

export const TextLink = ({ href, children, className = "" }) => (
  <Link
    href={href}
    className={`group inline-flex items-center gap-1 text-[14px] font-semibold text-[var(--aq-teal-ink)] hover:text-[var(--aq-navy)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)] rounded ${className}`}
  >
    {children}
    <ArrowRight
      size={15}
      className="transition-transform duration-200 group-hover:translate-x-0.5"
      aria-hidden="true"
    />
  </Link>
);

/** Visible breadcrumb trail; the JSON-LD BreadcrumbList comes from the SEO head. */
export const Breadcrumbs = ({ items = [] }) => (
  <nav aria-label="Breadcrumb" className="min-w-0">
    <ol className="flex min-w-0 items-center gap-1 overflow-x-auto whitespace-nowrap text-[13px] text-[var(--aq-ink-3)] [scrollbar-width:none]">
      {items.map((item, index) => {
        const last = index === items.length - 1;
        return (
          <li key={`${item.name}-${index}`} className="flex items-center gap-1">
            {index ? (
              <ChevronRight size={13} aria-hidden="true" className="shrink-0" />
            ) : null}
            {last || !item.href ? (
              <span
                aria-current={last ? "page" : undefined}
                className={
                  last ? "truncate font-medium text-[var(--aq-navy)]" : ""
                }
              >
                {item.name}
              </span>
            ) : (
              <Link
                href={item.href}
                className="rounded hover:text-[var(--aq-navy)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)]"
              >
                {item.name}
              </Link>
            )}
          </li>
        );
      })}
    </ol>
  </nav>
);

/** A segmented control whose highlight slides between options. */
export const Segmented = ({
  options,
  value,
  onChange,
  label,
  className = "",
}) => {
  const id = useId();
  return (
    <LayoutGroup id={id}>
      <div
        role="tablist"
        aria-label={label}
        className={`flex max-w-full gap-1 overflow-x-auto rounded-full bg-[var(--aq-frame)] p-1 [scrollbar-width:none] ${className}`}
      >
        {options.map((option) => {
          const active = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(option.value)}
              className={`relative h-9 shrink-0 rounded-full px-3.5 text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)] ${
                active
                  ? "text-[var(--aq-navy)]"
                  : "text-[var(--aq-ink-2)] hover:text-[var(--aq-navy)]"
              }`}
            >
              {active ? (
                <motion.span
                  layoutId="segment"
                  transition={SPRING}
                  className="absolute inset-0 rounded-full bg-white shadow-[0_1px_2px_rgba(11,27,43,0.1)]"
                />
              ) : null}
              <span className="relative">
                {option.label}
                {option.count ? (
                  <span className="ml-1 font-normal text-[var(--aq-ink-3)] tabular-nums">
                    {option.count}
                  </span>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>
    </LayoutGroup>
  );
};

/** Horizontal rail on phones (swipe, snap), grid from tablet up. */
export const ProductRail = ({ products = [], label }) => (
  <ul
    aria-label={label}
    className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-5 sm:overflow-visible sm:px-0 lg:grid-cols-4"
  >
    {products.map((product, index) => (
      <li
        key={product._id || index}
        className="w-[62%] shrink-0 snap-start sm:w-auto"
      >
        <StoreProductCard product={product} />
      </li>
    ))}
  </ul>
);

export const GuideCard = ({ blog, compact = false }) => (
  <article className="group relative flex h-full flex-col overflow-hidden rounded-ak-card bg-[var(--aq-paper)] ring-1 ring-[var(--aq-line)] transition-shadow duration-300 hover:shadow-[var(--ak-shadow-2)]">
    {!compact && blog.image ? (
      <div className="relative aspect-[16/9] overflow-hidden bg-[var(--aq-frame)]">
        <LazyImage
          src={blog.image}
          alt={blog.imageAlt || blog.title}
          fill
          sizes="(min-width:1024px) 30vw, (min-width:640px) 45vw, 80vw"
          className="absolute inset-0"
          imgClassName="object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] [@media(hover:hover)]:group-hover:scale-[1.03]"
        />
      </div>
    ) : null}
    <div className="flex flex-1 flex-col p-4 sm:p-5">
      <h3 className="text-[15px] font-semibold leading-snug text-[var(--aq-navy)] sm:text-[16px]">
        <Link
          href={`/blog/${blog.slug}`}
          className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-[var(--aq-teal)] focus-visible:after:rounded-ak-card"
        >
          {blog.title}
        </Link>
      </h3>
      {blog.shortDescription ? (
        <p className="mt-2 line-clamp-3 text-[13px] leading-5 text-[var(--aq-ink-2)]">
          {blog.shortDescription}
        </p>
      ) : null}
      <span
        className="mt-auto pt-3 text-[13px] font-semibold text-[var(--aq-teal-ink)]"
        aria-hidden="true"
      >
        Read the guide →
      </span>
    </div>
  </article>
);

/** Guides grouped by customer topic, switched with tabs. */
export const GuidesByTopic = ({ topics = [], fallback = [] }) => {
  const [active, setActive] = useState(topics[0]?.key || "all");
  const reduced = useReducedMotion();
  const groups = topics.length
    ? topics
    : [{ key: "all", label: "All guides", blogs: fallback }];
  const current = groups.find((g) => g.key === active) || groups[0];
  if (!current?.blogs?.length) return null;
  return (
    <div>
      {groups.length > 1 ? (
        <Segmented
          label="Guide topics"
          value={current.key}
          onChange={setActive}
          options={groups.map((g) => ({
            value: g.key,
            label: g.label,
            count: g.blogs.length,
          }))}
          className="mb-5 w-fit"
        />
      ) : null}
      <AnimatePresence mode="wait" initial={false}>
        <motion.ul
          key={current.key}
          role="tabpanel"
          aria-label={current.label}
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
          animate={{
            opacity: 1,
            y: 0,
            transition: { duration: 0.26, ease: EASE },
          }}
          exit={{ opacity: 0, transition: { duration: 0.12 } }}
          className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:px-0 lg:grid-cols-3"
        >
          {current.blogs.slice(0, 6).map((blog) => (
            <li
              key={blog.slug}
              className="w-[80%] shrink-0 snap-start sm:w-auto"
            >
              <GuideCard blog={blog} />
            </li>
          ))}
        </motion.ul>
      </AnimatePresence>
    </div>
  );
};

/** Accordion: one open at a time, height animates, content stays in the DOM for crawlers. */
export const FaqList = ({ faqs = [] }) => {
  const [open, setOpen] = useState(faqs[0]?.id || null);
  const reduced = useReducedMotion();
  const base = useId();
  if (!faqs.length) return null;
  return (
    <ul className="divide-y divide-[var(--aq-line)] rounded-ak-card bg-[var(--aq-paper)] ring-1 ring-[var(--aq-line)]">
      {faqs.map((faq) => {
        const expanded = open === faq.id;
        const panelId = `${base}-${faq.id}`;
        return (
          <li key={faq.id}>
            <h3>
              <button
                type="button"
                aria-expanded={expanded}
                aria-controls={panelId}
                onClick={() => setOpen(expanded ? null : faq.id)}
                className="flex w-full items-start justify-between gap-4 px-4 py-4 text-left text-[15px] font-semibold leading-snug text-[var(--aq-navy)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--aq-teal)] sm:px-6"
              >
                {faq.question}
                <motion.span
                  animate={{ rotate: expanded ? 180 : 0 }}
                  transition={reduced ? { duration: 0 } : SPRING}
                  className="mt-0.5 shrink-0 text-[var(--aq-ink-3)]"
                >
                  <ChevronDown size={18} aria-hidden="true" />
                </motion.span>
              </button>
            </h3>
            <motion.div
              id={panelId}
              initial={false}
              animate={{
                height: expanded ? "auto" : 0,
                opacity: expanded ? 1 : 0,
              }}
              transition={
                reduced ? { duration: 0 } : { duration: 0.3, ease: EASE }
              }
              className="overflow-hidden"
              aria-hidden={!expanded}
            >
              <div className="px-4 pb-5 text-[14px] leading-6 text-[var(--aq-ink-2)] sm:px-6">
                <p>{faq.answer}</p>
                {faq.href ? (
                  <TextLink href={faq.href} className="mt-2">
                    Read the full guide
                  </TextLink>
                ) : null}
              </div>
            </motion.div>
          </li>
        );
      })}
    </ul>
  );
};

/** Specification comparison; the first column stays put while the table scrolls sideways. */
export const SpecCompare = ({ products = [], rows = [], currentId = "" }) => {
  if (products.length < 2 || !rows.length) return null;
  return (
    <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <table className="w-full min-w-[560px] border-separate border-spacing-0 overflow-hidden rounded-ak-card bg-[var(--aq-paper)] text-left text-[13px] ring-1 ring-[var(--aq-line)]">
        <caption className="sr-only">Specification comparison</caption>
        <thead>
          <tr>
            <th
              scope="col"
              className="sticky left-0 z-10 w-36 bg-[var(--aq-paper)] p-3 align-bottom text-[12px] font-medium text-[var(--aq-ink-3)] sm:w-48 sm:p-4"
            >
              Specification
            </th>
            {products.map((p) => {
              const { price } = pricing(p);
              const current = p._id === currentId;
              return (
                <th
                  key={p._id}
                  scope="col"
                  className={`p-3 align-bottom sm:p-4 ${current ? "bg-[var(--aq-teal-soft)]" : ""}`}
                >
                  <div className="relative mb-2 h-16 w-16 overflow-hidden rounded-xl bg-[var(--aq-frame)]">
                    <LazyImage
                      src={photosOf(p)[0]}
                      alt=""
                      fill
                      sizes="64px"
                      className="absolute inset-0"
                      imgClassName="object-contain p-1.5 mix-blend-multiply"
                    />
                  </div>
                  {current ? (
                    <span className="block text-[14px] font-semibold leading-snug text-[var(--aq-navy)]">
                      {displayTitle(p)}
                    </span>
                  ) : (
                    <Link
                      href={productHref(p)}
                      className="block text-[14px] font-semibold leading-snug text-[var(--aq-navy)] hover:underline"
                    >
                      {displayTitle(p)}
                    </Link>
                  )}
                  <span className="mt-1 block font-semibold tabular-nums text-[var(--aq-ink-2)]">
                    {formatINR(price)}
                  </span>
                  {current ? (
                    <span className="mt-1 block text-[11px] font-semibold text-[var(--aq-teal-ink)]">
                      This product
                    </span>
                  ) : null}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label}>
              <th
                scope="row"
                className="sticky left-0 z-10 border-t border-[var(--aq-line)] bg-[var(--aq-paper)] p-3 align-top font-medium text-[var(--aq-ink-2)] sm:p-4"
              >
                {row.label}
              </th>
              {row.values.map((value, index) => (
                <td
                  key={`${row.label}-${index}`}
                  className={`border-t border-[var(--aq-line)] p-3 align-top text-[var(--aq-navy)] sm:p-4 ${products[index]?._id === currentId ? "bg-[var(--aq-teal-soft)]/60" : ""}`}
                >
                  {value}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
