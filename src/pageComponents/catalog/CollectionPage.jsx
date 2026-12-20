// One showroom page for every category and subcategory. Everything shown is
// derived from the live catalogue: the collection's own copy and photo, its
// products and their specifications, and the blogs the backend links to it.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AnimatePresence,
  LayoutGroup,
  MotionConfig,
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "framer-motion";
import {
  ArrowDown,
  Check,
  MessageCircle,
  PhoneCall,
  RotateCcw,
  SlidersHorizontal,
  Wrench,
} from "lucide-react";
import AquaLayout from "@/components/Layout/Layout";
import LazyImage from "@/components/image/LazyImage";
import StoreProductCard from "@/components/cards/StoreProductCard";
import RecentlyBought from "@/components/demand/RecentlyBought";
import AquaEnquireForm from "@/components/common/commonDialogs/enquireForm";
import {
  AquaCardSkeleton,
  AquaSkeletonGrid,
} from "@/components/loaders/AquaCardSkeleton";
import { FilterSheet } from "@/pageComponents/shop/FilterSheet";
import CompareTray from "@/pageComponents/showroom/CompareTray";
import useShowroomActions from "@/pageComponents/showroom/useShowroomActions";
import {
  displayBrand,
  displayTitle,
  formatINR,
  photosOf,
  prettyLabel,
  pricing,
  productHref,
  stockOf,
} from "@/pageComponents/showroom/catalog";
import CategoryServiceOperations from "@/services/category";
import SubCategoryServiceOperations from "@/services/subcategory";
import useAssistant from "@/utils/assistant";
import { collectionSeo } from "@/utils/catalogSeo";
import {
  compareRows,
  computePicks,
  parseDescription,
  specFacets,
  specValue,
  textOf,
} from "@/utils/catalogContent";
import {
  Breadcrumbs,
  EASE,
  FaqList,
  GuidesByTopic,
  ProductRail,
  Reveal,
  SectionHeader,
  SPRING,
  SpecCompare,
  TextLink,
} from "./parts";

const NO_PRODUCTS = [];
const SORTS = [
  ["recommended", "Recommended"],
  ["price-low", "Price: low to high"],
  ["price-high", "Price: high to low"],
  ["rating", "Top rated"],
  ["saving", "Biggest saving"],
];
const EMPTY_FILTERS = { inStock: false, sub: "", band: "", specs: {} };

const idOf = (v) =>
  v && typeof v === "object" ? v._id || "" : v ? String(v) : "";
const collectionHref = (type, title) => `/${type}/${encodeURIComponent(title)}`;

const splitSentences = (text) =>
  String(text || "")
    .split(/(?<=[.!?])\s+(?=[A-Z])/)
    .filter(Boolean);

// Up to three price bands at the catalogue's own thirds, rounded to ₹5,000.
function priceBands(products) {
  const prices = products
    .map((p) => pricing(p).price)
    .filter(Boolean)
    .sort((a, b) => a - b);
  if (prices.length < 4) return [];
  const round = (n) => Math.ceil(n / 5000) * 5000;
  const low = round(prices[Math.floor(prices.length / 3)]);
  const high = round(prices[Math.floor((prices.length * 2) / 3)]);
  const bands = [
    { key: "low", label: `Up to ${formatINR(low)}`, test: (x) => x <= low },
    {
      key: "mid",
      label: `${formatINR(low)} – ${formatINR(high)}`,
      test: (x) => x > low && x <= high,
    },
    { key: "high", label: `Over ${formatINR(high)}`, test: (x) => x > high },
  ];
  return bands
    .filter((b) => low !== high || b.key !== "mid")
    .filter((b) => prices.some(b.test));
}

const LoadingState = () => (
  <div className="space-y-14" aria-label="Loading collection" role="status">
    <AquaCardSkeleton variant="hero" />
    <AquaSkeletonGrid count={3} />
    <span className="sr-only">Loading products…</span>
  </div>
);

const FilterGroup = ({ title, children }) => (
  <fieldset className="border-b border-[var(--aq-line)] py-4 last:border-0">
    <legend className="mb-3 text-[13px] font-semibold text-[var(--aq-navy)]">
      {title}
    </legend>
    <div className="flex flex-wrap gap-2">{children}</div>
  </fieldset>
);

const Chip = ({ active, onClick, children, count }) => (
  <button
    type="button"
    aria-pressed={active}
    onClick={onClick}
    className={`inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)] ${
      active
        ? "bg-[var(--aq-navy)] font-semibold text-white"
        : "bg-[var(--aq-paper)] text-[var(--aq-ink-2)] ring-1 ring-[var(--aq-line)] hover:text-[var(--aq-navy)]"
    }`}
  >
    {active ? <Check size={14} aria-hidden="true" /> : null}
    {children}
    {count != null ? (
      <span
        className={`tabular-nums ${active ? "text-white/70" : "text-[var(--aq-ink-3)]"}`}
      >
        {count}
      </span>
    ) : null}
  </button>
);

/**
 * The hero photo drifts a few pixels against the scroll, inside its frame,
 * so the frame reads as a window. Its own wrapper owns the transform; off
 * under reduced motion.
 */
const HeroPhoto = ({ src, alt }) => {
  const ref = useRef(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], [-18, 18]);
  return (
    <motion.div
      ref={ref}
      style={{ y: reduced ? 0 : y }}
      className="absolute -inset-y-6 inset-x-0"
    >
      <LazyImage
        src={src}
        alt={alt}
        fill
        priority
        sizes="(min-width:1024px) 640px, 100vw"
        className="absolute inset-0"
        imgClassName="object-cover"
      />
    </motion.div>
  );
};

const CollectionPage = ({
  type = "category",
  id,
  initialCollection = null,
  initialProducts = NO_PRODUCTS,
  content = null,
}) => {
  const [collection, setCollection] = useState(initialCollection || {});
  const [products, setProducts] = useState(initialProducts);
  const [isLoading, setIsLoading] = useState(!initialCollection);
  const [errorMessage, setErrorMessage] = useState("");
  const [sort, setSort] = useState("recommended");
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [consultOpen, setConsultOpen] = useState(false);
  const actions = useShowroomActions();
  const { openAssistant, available: assistantAvailable } = useAssistant();
  const reduced = useReducedMotion();

  // New props (client-side navigation) reset the view during render.
  const [viewFor, setViewFor] = useState({
    id,
    initialCollection,
    initialProducts,
  });
  if (
    viewFor.id !== id ||
    viewFor.initialCollection !== initialCollection ||
    viewFor.initialProducts !== initialProducts
  ) {
    setViewFor({ id, initialCollection, initialProducts });
    setFilters(EMPTY_FILTERS);
    setSort("recommended");
    if (initialCollection) {
      setCollection(initialCollection);
      setProducts(initialProducts || []);
      setErrorMessage("");
      setIsLoading(false);
    } else if (id) {
      setIsLoading(true);
      setErrorMessage("");
    }
  }

  // The server could not load the collection (503): try again in the browser.
  useEffect(() => {
    if (initialCollection || !id) return;
    const load =
      type === "subcategory"
        ? SubCategoryServiceOperations.SubCategoryByTitle
        : CategoryServiceOperations.CategoyByTitle;
    load(id)
      .then((res) => {
        setCollection(res.data.data);
        setProducts(res.data.relatedProducts || []);
      })
      .catch(() =>
        setErrorMessage(
          "We couldn’t load this collection right now. Please try again.",
        ),
      )
      .finally(() => setIsLoading(false));
  }, [id, initialCollection, type]);

  const parent = type === "subcategory" ? collection?.category : null;
  const built = collectionSeo({ type, collection, parent, products });
  const seo = {
    title: built.title,
    name: built.name,
    description: built.description,
    image: collection?.photos?.[0]?.secure_url || undefined,
    url: built.url,
    keywords: collection.keywords,
    canonical: built.url,
    photos: collection?.photos?.[0]?.secure_url,
    follow: true,
    trail: built.trail,
  };

  const name = prettyLabel(built.name) || built.name;
  const heading = collection?.h1 || name;
  const about = textOf(collection?.description || "");
  const lede = splitSentences(about).slice(0, 2).join(" ");
  const aboutRest = splitSentences(about).slice(2);

  const meta = useMemo(() => {
    const prices = products.map((p) => pricing(p).price).filter(Boolean);
    const brands = [...new Set(products.map(displayBrand))];
    return {
      min: prices.length ? Math.min(...prices) : 0,
      max: prices.length ? Math.max(...prices) : 0,
      brands,
      inStock: products.filter((p) => stockOf(p).inStock).length,
    };
  }, [products]);

  // Products carry their subcategory as an id (or a populated record).
  const subTitles = useMemo(
    () =>
      new Map(
        (content?.navigation?.subcategories || []).map((sub) => [
          sub._id,
          sub.title,
        ]),
      ),
    [content],
  );
  const subOf = useCallback(
    (p) =>
      (p?.subCategory && typeof p.subCategory === "object"
        ? p.subCategory.title
        : subTitles.get(idOf(p?.subCategory))) || "",
    [subTitles],
  );

  const subcategoryOptions = useMemo(() => {
    if (type !== "category") return [];
    const counts = new Map();
    for (const p of products) {
      const title = subOf(p);
      if (title) counts.set(title, (counts.get(title) || 0) + 1);
    }
    return [...counts.entries()].map(([title, count]) => ({ title, count }));
  }, [products, type, subOf]);

  const facets = useMemo(() => specFacets(products), [products]);
  const bands = useMemo(() => priceBands(products), [products]);
  const picks = useMemo(() => computePicks(products), [products]);
  const rows = useMemo(
    () => (content?.compare?.length ? content.compare : compareRows(products)),
    [content, products],
  );

  const visible = useMemo(() => {
    const band = bands.find((b) => b.key === filters.band);
    const list = products.filter((p) => {
      if (filters.inStock && !stockOf(p).inStock) return false;
      if (filters.sub && subOf(p) !== filters.sub) return false;
      if (band && !band.test(pricing(p).price)) return false;
      for (const [label, value] of Object.entries(filters.specs)) {
        if (value && specValue(p, label) !== value) return false;
      }
      return true;
    });
    const by = {
      "price-low": (a, b) => pricing(a).price - pricing(b).price,
      "price-high": (a, b) => pricing(b).price - pricing(a).price,
      rating: (a, b) =>
        Number(b.ratings) - Number(a.ratings) ||
        Number(b.numberOfReviews) - Number(a.numberOfReviews),
      saving: (a, b) => pricing(b).saving - pricing(a).saving,
    }[sort];
    // Recommended keeps the catalogue's order, with sold-out items last.
    return by
      ? [...list].sort(by)
      : [...list].sort(
          (a, b) => Number(stockOf(b).inStock) - Number(stockOf(a).inStock),
        );
  }, [products, filters, sort, bands, subOf]);

  const activeCount =
    (filters.inStock ? 1 : 0) +
    (filters.sub ? 1 : 0) +
    (filters.band ? 1 : 0) +
    Object.values(filters.specs).filter(Boolean).length;
  const setSpec = (label, value) =>
    setFilters((f) => ({
      ...f,
      specs: { ...f.specs, [label]: f.specs[label] === value ? "" : value },
    }));

  // Installation notes as the products state them, grouped by wording.
  const installNotes = useMemo(() => {
    const groups = new Map();
    for (const p of products) {
      for (const note of parseDescription(p.description).notes) {
        if (!/install|plumb/i.test(note.text)) continue;
        const entry = groups.get(note.text) || {
          text: note.text,
          products: [],
        };
        entry.products.push(displayTitle(p));
        groups.set(note.text, entry);
      }
    }
    return [...groups.values()].slice(0, 4);
  }, [products]);

  const navCategories = content?.navigation?.categories || [];
  const navSubs = content?.navigation?.subcategories || [];
  const parentTitle = content?.parent?.title || parent?.title || "";
  const askPrompt = `I'm looking at ${name.toLowerCase()} on Aquakart. Which one suits my home, and what should I check before buying?`;

  const crumbs = [
    { name: "Home", href: "/" },
    { name: "Shop", href: "/shop" },
    ...(type === "subcategory" && parentTitle
      ? [
          {
            name: prettyLabel(parentTitle),
            href: collectionHref("category", parentTitle),
          },
        ]
      : []),
    { name },
  ];

  const heroPhoto = collection?.photos?.[0]?.secure_url;
  const showcase = products.filter((p) => photosOf(p)[0]).slice(0, 2);

  return (
    <AquaLayout
      {...(type === "subcategory"
        ? { subcategoryData: seo }
        : { categoryData: seo })}
      productListData={products}
    >
      <MotionConfig reducedMotion="user">
        <div
          className={`ak-container pt-2 ${actions.compareList.length ? "pb-44 sm:pb-32" : "pb-24"}`}
        >
          <Breadcrumbs items={crumbs} />

          {isLoading ? (
            <div className="mt-8">
              <LoadingState />
            </div>
          ) : errorMessage ? (
            <div
              role="alert"
              className="mt-8 rounded-ak-card bg-rose-50 p-10 text-center ring-1 ring-rose-200"
            >
              <p className="text-[16px] font-semibold text-rose-700">
                {errorMessage}
              </p>
              <Link
                href="/shop"
                className="mt-4 inline-block text-[14px] font-semibold text-[var(--aq-teal-ink)] underline"
              >
                Browse the shop
              </Link>
            </div>
          ) : (
            <>
              {/* Hero: the collection's own words beside its own photography. */}
              <header className="mt-5 grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-14">
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, ease: EASE }}
                >
                  <p className="text-[13px] font-medium text-[var(--aq-teal-ink)]">
                    {type === "subcategory" && parentTitle
                      ? prettyLabel(parentTitle)
                      : "Aquakart showroom · Hyderabad"}
                  </p>
                  <h1 className="ak-title mt-2">{heading}</h1>
                  {lede ? (
                    <p className="ak-lede mt-4 max-w-xl">{lede}</p>
                  ) : null}
                  <dl className="mt-6 grid max-w-lg grid-cols-3 gap-px overflow-hidden rounded-2xl bg-[var(--aq-line)] ring-1 ring-[var(--aq-line)]">
                    {[
                      ["Products", products.length],
                      ["From", meta.min ? formatINR(meta.min) : "—"],
                      ["In stock", meta.inStock],
                    ].map(([label, value]) => (
                      <div
                        key={label}
                        className="bg-[var(--aq-paper)] px-3 py-3 sm:px-4"
                      >
                        <dt className="text-[12px] text-[var(--aq-ink-3)]">
                          {label}
                        </dt>
                        <dd className="mt-0.5 font-[family-name:var(--font-bricolage)] text-[18px] font-semibold tabular-nums text-[var(--aq-navy)] sm:text-[20px]">
                          {value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  <div className="mt-6 flex flex-wrap gap-3">
                    <a
                      href="#products"
                      className="inline-flex h-11 items-center gap-2 rounded-full bg-[var(--aq-navy)] px-5 text-[14px] font-semibold text-white transition hover:bg-[#1a2c46] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)] focus-visible:ring-offset-2 active:scale-[0.98]"
                    >
                      See {products.length}{" "}
                      {products.length === 1 ? "product" : "products"}
                      <ArrowDown size={16} aria-hidden="true" />
                    </a>
                    <button
                      type="button"
                      onClick={() => setConsultOpen(true)}
                      className="inline-flex h-11 items-center gap-2 rounded-full bg-[var(--aq-paper)] px-5 text-[14px] font-semibold text-[var(--aq-navy)] ring-1 ring-[var(--aq-line)] transition hover:ring-[var(--aq-ink-3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)] active:scale-[0.98]"
                    >
                      <PhoneCall size={16} aria-hidden="true" />
                      Talk to an expert
                    </button>
                  </div>
                </motion.div>

                <motion.figure
                  initial={
                    reduced
                      ? false
                      : {
                          clipPath: "inset(6% 6% 6% 6% round 24px)",
                          opacity: 0.6,
                        }
                  }
                  animate={{
                    clipPath: "inset(0% 0% 0% 0% round 24px)",
                    opacity: 1,
                  }}
                  transition={{ duration: 0.8, ease: EASE }}
                  className="relative aspect-[4/3] overflow-hidden rounded-ak-card bg-[var(--aq-frame)]"
                >
                  {heroPhoto ? (
                    <HeroPhoto src={heroPhoto} alt={`${name} at Aquakart`} />
                  ) : null}
                  {showcase.length ? (
                    <ul className="absolute inset-x-3 bottom-3 flex gap-2 sm:inset-x-4 sm:bottom-4">
                      {showcase.map((p, index) => (
                        <motion.li
                          key={p._id}
                          initial={reduced ? false : { opacity: 0, y: 12 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            delay: 0.35 + index * 0.06,
                            duration: 0.4,
                            ease: EASE,
                          }}
                          className="min-w-0 flex-1 sm:max-w-[15rem]"
                        >
                          <Link
                            href={productHref(p)}
                            className="flex items-center gap-2.5 rounded-2xl bg-white/95 p-2 pr-3 shadow-[var(--ak-shadow-2)] ring-1 ring-black/5 transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)]"
                          >
                            <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-[var(--aq-frame)]">
                              <LazyImage
                                src={photosOf(p)[0]}
                                alt=""
                                fill
                                sizes="44px"
                                className="absolute inset-0"
                                imgClassName="object-contain p-1 mix-blend-multiply"
                              />
                            </span>
                            <span className="min-w-0">
                              <span className="block truncate text-[12px] font-semibold text-[var(--aq-navy)]">
                                {displayTitle(p)}
                              </span>
                              <span className="block text-[12px] tabular-nums text-[var(--aq-ink-2)]">
                                {formatINR(pricing(p).price)}
                              </span>
                            </span>
                          </Link>
                        </motion.li>
                      ))}
                    </ul>
                  ) : null}
                </motion.figure>
              </header>

              {/* Collection navigation: switch categories, then narrow to a type. */}
              {navCategories.length || navSubs.length ? (
                <nav aria-label="Collections" className="mt-10 space-y-4">
                  {navCategories.length ? (
                    <LayoutGroup id="collection-switcher">
                      <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
                        {navCategories.map((c) => {
                          const current =
                            type === "category"
                              ? c._id === collection._id
                              : c.title === parentTitle;
                          return (
                            <li key={c._id} className="shrink-0">
                              <Link
                                href={collectionHref("category", c.title)}
                                aria-current={
                                  type === "category" && current
                                    ? "page"
                                    : undefined
                                }
                                className={`relative inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)] ${
                                  current
                                    ? "text-white"
                                    : "text-[var(--aq-ink-2)] ring-1 ring-[var(--aq-line)] hover:text-[var(--aq-navy)]"
                                }`}
                              >
                                {current ? (
                                  <motion.span
                                    layoutId="collection-pill"
                                    transition={SPRING}
                                    className="absolute inset-0 rounded-full bg-[var(--aq-navy)]"
                                  />
                                ) : null}
                                <span className="relative">
                                  {prettyLabel(c.title)}
                                </span>
                                <span
                                  className={`relative tabular-nums ${current ? "text-white/70" : "text-[var(--aq-ink-3)]"}`}
                                >
                                  {c.count}
                                </span>
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    </LayoutGroup>
                  ) : null}

                  {navSubs.length ? (
                    <ul className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:px-0 lg:grid-cols-4">
                      {navSubs.map((s) => {
                        const current =
                          type === "subcategory" && s._id === collection._id;
                        return (
                          <li
                            key={s._id}
                            className="w-[72%] shrink-0 snap-start sm:w-auto"
                          >
                            <Link
                              href={collectionHref("subcategory", s.title)}
                              aria-current={current ? "page" : undefined}
                              className={`group flex items-center gap-3 rounded-2xl p-2 pr-4 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)] ${
                                current
                                  ? "bg-[var(--aq-teal-soft)] ring-1 ring-[var(--aq-teal)]"
                                  : "bg-[var(--aq-paper)] ring-1 ring-[var(--aq-line)] hover:shadow-[var(--ak-shadow-2)]"
                              }`}
                            >
                              <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[var(--aq-frame)]">
                                {s.image ? (
                                  <LazyImage
                                    src={s.image}
                                    alt=""
                                    fill
                                    sizes="56px"
                                    className="absolute inset-0"
                                    imgClassName="object-cover transition-transform duration-500 [@media(hover:hover)]:group-hover:scale-105"
                                  />
                                ) : null}
                              </span>
                              <span className="min-w-0">
                                <span className="block truncate text-[14px] font-semibold text-[var(--aq-navy)]">
                                  {prettyLabel(s.title)}
                                </span>
                                <span className="block text-[12px] text-[var(--aq-ink-3)]">
                                  {s.count}{" "}
                                  {s.count === 1 ? "product" : "products"}
                                </span>
                              </span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  ) : null}
                </nav>
              ) : null}

              <RecentlyBought products={products} className="mt-10" />

              {/* Picks: each one states the fact it was chosen on. */}
              {picks.length ? (
                <Reveal className="mt-14" aria-labelledby="picks-title">
                  <SectionHeader
                    id="picks-title"
                    kicker="Where to start"
                    title={`Help choosing ${name.toLowerCase()}`}
                  >
                    Picked from this collection’s own prices and reviews, or ask
                    Aqua about your home.
                  </SectionHeader>
                  <div className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:px-0 lg:grid-cols-4">
                    {picks.map((pick) => (
                      <Link
                        key={pick.key}
                        href={productHref(pick.product)}
                        className="group flex w-[78%] shrink-0 snap-start items-center gap-3 rounded-ak-card bg-[var(--aq-paper)] p-3 sm:w-auto ring-1 ring-[var(--aq-line)] transition hover:shadow-[var(--ak-shadow-2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)]"
                      >
                        <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-[var(--aq-frame)]">
                          <LazyImage
                            src={photosOf(pick.product)[0]}
                            alt=""
                            fill
                            sizes="64px"
                            className="absolute inset-0"
                            imgClassName="object-contain p-1.5 mix-blend-multiply"
                          />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[12px] font-semibold text-[var(--aq-teal-ink)]">
                            {pick.label}
                          </span>
                          <span className="block truncate text-[14px] font-semibold text-[var(--aq-navy)]">
                            {displayTitle(pick.product)}
                          </span>
                          <span className="block text-[12px] tabular-nums text-[var(--aq-ink-2)]">
                            {pick.reason}
                          </span>
                        </span>
                      </Link>
                    ))}
                    <button
                      type="button"
                      onClick={() => openAssistant(askPrompt)}
                      disabled={!assistantAvailable}
                      className="flex w-[78%] shrink-0 snap-start items-center gap-3 rounded-ak-card bg-[var(--aq-navy)] p-3 sm:w-auto text-left text-white transition hover:bg-[#1a2c46] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)] focus-visible:ring-offset-2 disabled:opacity-60"
                    >
                      <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-white/10">
                        <MessageCircle size={22} aria-hidden="true" />
                      </span>
                      <span>
                        <span className="block text-[14px] font-semibold">
                          Ask Aqua
                        </span>
                        <span className="block text-[12px] text-white/75">
                          Describe your water and home; get a recommendation.
                        </span>
                      </span>
                    </button>
                  </div>
                </Reveal>
              ) : null}

              {/* The collection. */}
              <section
                id="products"
                aria-labelledby="products-title"
                className="mt-14 scroll-mt-28"
              >
                <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h2 id="products-title" className="ak-section-title">
                      All {name.toLowerCase()}
                    </h2>
                    <p
                      className="mt-1 text-[14px] text-[var(--aq-ink-2)]"
                      aria-live="polite"
                    >
                      Showing {visible.length} of {products.length}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="relative">
                      <span className="sr-only">Sort products</span>
                      <select
                        value={sort}
                        onChange={(event) => setSort(event.target.value)}
                        className="h-10 appearance-none rounded-full bg-[var(--aq-paper)] pl-4 pr-9 text-[13px] font-semibold text-[var(--aq-navy)] ring-1 ring-[var(--aq-line)] outline-none focus:ring-2 focus:ring-[var(--aq-teal)]"
                      >
                        {SORTS.map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[10px] text-[var(--aq-ink-3)]"
                      >
                        ▼
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setFiltersOpen(true)}
                      aria-haspopup="dialog"
                      aria-expanded={filtersOpen}
                      aria-label={`Filters${activeCount ? `, ${activeCount} active` : ""}`}
                      className="relative inline-flex h-10 items-center gap-2 rounded-full bg-[var(--aq-paper)] px-4 text-[13px] font-semibold text-[var(--aq-navy)] ring-1 ring-[var(--aq-line)] transition hover:ring-[var(--aq-ink-3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)]"
                    >
                      <SlidersHorizontal size={16} aria-hidden="true" />
                      Filters
                      {activeCount ? (
                        <span className="grid h-5 min-w-5 place-items-center rounded-full bg-[var(--aq-teal)] px-1 text-[11px] text-white tabular-nums">
                          {activeCount}
                        </span>
                      ) : null}
                    </button>
                  </div>
                </div>

                {activeCount ? (
                  <div className="mb-4 flex flex-wrap items-center gap-2">
                    {filters.inStock ? (
                      <Chip
                        active
                        onClick={() =>
                          setFilters((f) => ({ ...f, inStock: false }))
                        }
                      >
                        In stock
                      </Chip>
                    ) : null}
                    {filters.sub ? (
                      <Chip
                        active
                        onClick={() => setFilters((f) => ({ ...f, sub: "" }))}
                      >
                        {prettyLabel(filters.sub)}
                      </Chip>
                    ) : null}
                    {filters.band ? (
                      <Chip
                        active
                        onClick={() => setFilters((f) => ({ ...f, band: "" }))}
                      >
                        {bands.find((b) => b.key === filters.band)?.label}
                      </Chip>
                    ) : null}
                    {Object.entries(filters.specs)
                      .filter(([, v]) => v)
                      .map(([label, value]) => (
                        <Chip
                          key={label}
                          active
                          onClick={() => setSpec(label, value)}
                        >
                          {value}
                        </Chip>
                      ))}
                    <button
                      type="button"
                      onClick={() => setFilters(EMPTY_FILTERS)}
                      className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-[var(--aq-ink-2)] hover:text-[var(--aq-navy)]"
                    >
                      <RotateCcw size={14} aria-hidden="true" />
                      Clear all
                    </button>
                  </div>
                ) : null}

                {visible.length ? (
                  <ul className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4">
                    <AnimatePresence initial={false} mode="popLayout">
                      {visible.map((product, index) => (
                        <motion.li
                          key={product._id}
                          layout={!reduced}
                          initial={{ opacity: 0, scale: 0.97 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{
                            opacity: 0,
                            scale: 0.97,
                            transition: { duration: 0.14 },
                          }}
                          transition={SPRING}
                        >
                          <StoreProductCard
                            product={product}
                            priority={index < 2}
                            subcategory={
                              type === "category" ? subOf(product) : ""
                            }
                          />
                        </motion.li>
                      ))}
                    </AnimatePresence>
                  </ul>
                ) : (
                  <div className="rounded-ak-card bg-[var(--aq-paper)] p-10 text-center ring-1 ring-[var(--aq-line)]">
                    <p className="text-[16px] font-semibold text-[var(--aq-navy)]">
                      {products.length
                        ? "Nothing matches these filters"
                        : "This collection is being restocked"}
                    </p>
                    {products.length ? (
                      <button
                        type="button"
                        onClick={() => setFilters(EMPTY_FILTERS)}
                        className="mt-4 inline-flex h-10 items-center rounded-full bg-[var(--aq-navy)] px-5 text-[13px] font-semibold text-white"
                      >
                        Clear filters
                      </button>
                    ) : (
                      <Link
                        href="/shop"
                        className="mt-4 inline-flex h-10 items-center rounded-full bg-[var(--aq-navy)] px-5 text-[13px] font-semibold text-white"
                      >
                        Browse the shop
                      </Link>
                    )}
                  </div>
                )}
              </section>

              {/* Side by side. */}
              {products.length > 1 && rows.length ? (
                <Reveal className="mt-16" aria-labelledby="compare-title">
                  <SectionHeader
                    id="compare-title"
                    kicker="Compare"
                    title="Specifications side by side"
                    action={
                      actions.compareList.length ? (
                        <TextLink href="/compare">
                          Open your comparison ({actions.compareList.length})
                        </TextLink>
                      ) : null
                    }
                  >
                    From each product’s listed specifications. Use the compare
                    button on any card to build your own comparison.
                  </SectionHeader>
                  <SpecCompare products={products.slice(0, 6)} rows={rows} />
                </Reveal>
              ) : null}

              {/* About the collection: the full copy, readable, beside installation facts. */}
              {about || installNotes.length ? (
                <Reveal
                  className="mt-16 grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-10"
                  aria-labelledby="about-title"
                >
                  <div>
                    <SectionHeader
                      id="about-title"
                      kicker="Buying guide"
                      title={`About ${name.toLowerCase()}`}
                    />
                    <div className="max-w-[68ch] space-y-4 text-[15px] leading-7 text-[var(--aq-ink-2)]">
                      {[
                        aboutRest.slice(0, Math.ceil(aboutRest.length / 2)),
                        aboutRest.slice(Math.ceil(aboutRest.length / 2)),
                      ]
                        .filter((part) => part.length)
                        .map((part, index) => (
                          <p key={index}>{part.join(" ")}</p>
                        ))}
                    </div>
                  </div>
                  <aside
                    aria-labelledby="install-title"
                    className="self-start rounded-ak-card bg-[var(--aq-paper)] p-5 ring-1 ring-[var(--aq-line)] sm:p-6"
                  >
                    <div className="flex items-center gap-2 text-[var(--aq-teal-ink)]">
                      <Wrench size={18} aria-hidden="true" />
                      <h2
                        id="install-title"
                        className="text-[16px] font-semibold text-[var(--aq-navy)]"
                      >
                        Installation and service
                      </h2>
                    </div>
                    {installNotes.length ? (
                      <ul className="mt-4 space-y-4">
                        {installNotes.map((note) => (
                          <li
                            key={note.text}
                            className="text-[14px] leading-6 text-[var(--aq-ink-2)]"
                          >
                            <p>{note.text}</p>
                            <p className="mt-1 text-[12px] text-[var(--aq-ink-3)]">
                              Applies to: {note.products.join(", ")}
                            </p>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-4 text-[14px] leading-6 text-[var(--aq-ink-2)]">
                        Installation details are on each product page. Our team
                        confirms site requirements before installation.
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => setConsultOpen(true)}
                      className="mt-5 inline-flex h-10 items-center gap-2 rounded-full bg-[var(--aq-navy)] px-4 text-[13px] font-semibold text-white transition hover:bg-[#1a2c46] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)] focus-visible:ring-offset-2"
                    >
                      <PhoneCall size={15} aria-hidden="true" />
                      Plan my installation
                    </button>
                  </aside>
                </Reveal>
              ) : null}

              {content?.faqs?.length ? (
                <Reveal className="mt-16" aria-labelledby="faq-title">
                  <SectionHeader
                    id="faq-title"
                    kicker="Questions"
                    title="Common questions"
                  />
                  <FaqList faqs={content.faqs} />
                </Reveal>
              ) : null}

              {content?.guides?.length ? (
                <Reveal className="mt-16" aria-labelledby="guides-title">
                  <SectionHeader
                    id="guides-title"
                    kicker="Guides"
                    title={`Read before you buy`}
                    action={<TextLink href="/blogs">All guides</TextLink>}
                  >
                    Aquakart articles linked to {name.toLowerCase()}, grouped by
                    what customers ask about.
                  </SectionHeader>
                  <GuidesByTopic
                    topics={content.topics}
                    fallback={content.guides}
                  />
                </Reveal>
              ) : null}

              {content?.complements?.length ? (
                <Reveal className="mt-16" aria-labelledby="complements-title">
                  <SectionHeader
                    id="complements-title"
                    kicker="Complete the system"
                    title="Often installed together"
                  />
                  <ProductRail
                    products={content.complements}
                    label="Products often installed together"
                  />
                </Reveal>
              ) : null}
            </>
          )}
        </div>

        <FilterSheet
          open={filtersOpen}
          onClose={() => setFiltersOpen(false)}
          onReset={() => setFilters(EMPTY_FILTERS)}
          resultCount={visible.length}
        >
          <FilterGroup title="Availability">
            <Chip
              active={filters.inStock}
              onClick={() => setFilters((f) => ({ ...f, inStock: !f.inStock }))}
              count={meta.inStock}
            >
              In stock
            </Chip>
          </FilterGroup>
          {subcategoryOptions.length > 1 ? (
            <FilterGroup title="Type">
              {subcategoryOptions.map((s) => (
                <Chip
                  key={s.title}
                  active={filters.sub === s.title}
                  onClick={() =>
                    setFilters((f) => ({
                      ...f,
                      sub: f.sub === s.title ? "" : s.title,
                    }))
                  }
                  count={s.count}
                >
                  {prettyLabel(s.title)}
                </Chip>
              ))}
            </FilterGroup>
          ) : null}
          {bands.length > 1 ? (
            <FilterGroup title="Price">
              {bands.map((b) => (
                <Chip
                  key={b.key}
                  active={filters.band === b.key}
                  onClick={() =>
                    setFilters((f) => ({
                      ...f,
                      band: f.band === b.key ? "" : b.key,
                    }))
                  }
                >
                  {b.label}
                </Chip>
              ))}
            </FilterGroup>
          ) : null}
          {facets.map((facet) => (
            <FilterGroup key={facet.label} title={facet.label}>
              {facet.values.map((value) => (
                <Chip
                  key={value}
                  active={filters.specs[facet.label] === value}
                  onClick={() => setSpec(facet.label, value)}
                >
                  {value}
                </Chip>
              ))}
            </FilterGroup>
          ))}
        </FilterSheet>

        <CompareTray
          items={actions.compareList}
          onRemove={actions.removeFromCompare}
        />

        <AquaEnquireForm
          open={consultOpen}
          close={() => setConsultOpen(false)}
          source={`${type}_page`}
          title={`Get help choosing ${name.toLowerCase()}`}
          defaultMessage={`I need help choosing ${name.toLowerCase()} for my home.`}
        />
      </MotionConfig>
    </AquaLayout>
  );
};

export default CollectionPage;
