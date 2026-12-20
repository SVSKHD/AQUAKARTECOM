"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  ChevronDown,
  Grid2X2,
  List,
  MessageCircle,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import AquaLayout from "@/components/Layout/Layout";
import ProductServiceOperations from "@/services/products";
import { useDemandFeed } from "@/components/demand/useDemandFeed";
import useAssistant, { productAssistantPrompt } from "@/utils/assistant";
import { getProductReviewStats } from "@/utils/reviewStats";
import ShopFiltersPanel from "@/pageComponents/shop/shopFilter";
import { FilterSheet } from "@/pageComponents/shop/FilterSheet";
import { CouponStrip } from "@/pageComponents/shop/shopQuickFilters";
import {
  latestInvoiceRows,
  mostPurchasedRows,
} from "@/pageComponents/shop/mostPurchased";
import {
  SORTS,
  buildLookup,
  categoryOf,
  displayBrand,
  formatINR,
  prettyLabel,
  pricing,
  productKey,
  searchText,
  stockOf,
  subcategoryOf,
} from "./catalog";
import ShowroomCard from "./ShowroomCard";
import QuickView from "./QuickView";
import CompareTray from "./CompareTray";
import { MostChosen, RecentlyInstalled } from "./SocialProof";
import useShowroomActions from "./useShowroomActions";

const EASE = [0.22, 1, 0.36, 1];
const PURCHASE_DAYS = 90;
const DEFAULT_FILTERS = {
  query: "",
  category: "All",
  subcategory: "All",
  brand: "All",
  price: null,
  inStockOnly: false,
  offersOnly: false,
  rating: 0,
};

const ASK_AQUA = [
  "Do I need a softener or a filter for my water?",
  "Which softener size suits a 3BHK?",
  "RO or UV for borewell water?",
];

const AskAquaTile = ({ onAsk, available }) => (
  <section
    aria-labelledby="aq-ask-title"
    className="flex h-full flex-col justify-between rounded-[18px] bg-[var(--aq-navy)] p-5 text-white"
  >
    <div>
      <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/10">
        <MessageCircle size={17} aria-hidden="true" />
      </span>
      <h2
        id="aq-ask-title"
        className="mt-4 font-[family-name:var(--font-bricolage)] text-[20px] font-semibold leading-tight tracking-[-0.02em]"
      >
        Not sure which one fits your water?
      </h2>
      <p className="mt-2 text-[13px] leading-5 text-white/72">
        Aqua knows this catalogue and Hyderabad&apos;s water. Ask in your own
        words.
      </p>
    </div>
    <div className="mt-5 flex flex-col gap-1.5">
      {ASK_AQUA.map((question) => (
        <button
          key={question}
          type="button"
          disabled={!available}
          onClick={() => onAsk(question)}
          className="rounded-[12px] bg-white/[0.07] px-3 py-2.5 text-left text-[13px] leading-snug text-white transition-colors hover:bg-white/[0.14] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-50"
        >
          {question}
        </button>
      ))}
    </div>
  </section>
);

const CollectionTabs = ({ items, value, onChange }) => (
  <div
    role="tablist"
    aria-label="Collections"
    className="-mx-1 flex min-w-0 gap-1 overflow-x-auto px-1 [mask-image:linear-gradient(to_right,#000_calc(100%-28px),transparent)] [scrollbar-width:none] md:[mask-image:none]"
  >
    {items.map((item) => {
      const active = item.value === value;
      return (
        <button
          key={item.value}
          type="button"
          role="tab"
          aria-selected={active}
          onClick={() => onChange(item.value)}
          className={`relative h-10 shrink-0 rounded-full px-3.5 text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)] ${
            active
              ? "text-white"
              : "text-[var(--aq-ink-2)] hover:text-[var(--aq-navy)]"
          }`}
        >
          {active ? (
            <motion.span
              layoutId="aq-collection-pill"
              aria-hidden="true"
              transition={{ type: "spring", stiffness: 460, damping: 40 }}
              className="absolute inset-0 -z-0 rounded-full bg-[var(--aq-navy)]"
            />
          ) : null}
          <span className="relative z-10">
            {item.label}
            <span
              className={`ml-1.5 tabular-nums ${active ? "text-white/65" : "text-[var(--aq-ink-3)]"}`}
            >
              {item.count}
            </span>
          </span>
        </button>
      );
    })}
  </div>
);

const ShowroomPage = ({
  initialProducts = [],
  initialError = "",
  initialCategories = [],
  initialSubcategories = [],
}) => {
  const [products, setProducts] = useState(initialProducts);
  const [error, setError] = useState(initialError);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [sortBy, setSortBy] = useState("recommended");
  const [view, setView] = useState("grid");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [quick, setQuick] = useState({ open: false, product: null });
  const searchRef = useRef(null);
  const actions = useShowroomActions();
  const { available: assistantAvailable, openAssistant } = useAssistant();
  // The page's own Ask Aqua button replaces the floating launcher here.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.aquaLauncher = "page";
    return () => {
      delete root.dataset.aquaLauncher;
    };
  }, []);
  const query = useDeferredValue(filters.query.trim().toLowerCase());

  const categoryLookup = useMemo(
    () => buildLookup(initialCategories),
    [initialCategories],
  );
  const subcategoryLookup = useMemo(
    () => buildLookup(initialSubcategories),
    [initialSubcategories],
  );

  const demand = useDemandFeed({ limit: 20, days: PURCHASE_DAYS });
  const chosenRows = useMemo(
    () => mostPurchasedRows(demand.result?.feed, products, 5),
    [demand.result, products],
  );
  const recentRows = useMemo(
    () => latestInvoiceRows(demand.result?.feed, products, 4),
    [demand.result, products],
  );
  const now = useMemo(
    // eslint-disable-next-line react-hooks/purity -- the feed loads after mount, so SSR and hydration match
    () => (demand.result ? Date.now() : null),
    [demand.result],
  );
  const popularity = useMemo(() => {
    const map = new Map();
    mostPurchasedRows(demand.result?.feed, products, 50).forEach((row) =>
      map.set(row.key, row.orders),
    );
    return map;
  }, [demand.result, products]);

  const meta = useMemo(() => {
    const categories = new Map();
    const subcategories = new Map();
    const brands = new Set();
    let min = Infinity;
    let max = 0;
    products.forEach((product) => {
      const category = categoryOf(product, categoryLookup);
      categories.set(category, (categories.get(category) || 0) + 1);
      const sub = subcategoryOf(product, subcategoryLookup);
      if (sub) {
        const key = `${category}|${sub}`;
        subcategories.set(key, (subcategories.get(key) || 0) + 1);
      }
      brands.add(displayBrand(product));
      const { price } = pricing(product);
      if (price > 0) {
        min = Math.min(min, price);
        max = Math.max(max, price);
      }
    });
    return {
      categories,
      subcategories,
      brands: [...brands].sort(),
      min: Number.isFinite(min) ? min : 0,
      max,
    };
  }, [products, categoryLookup, subcategoryLookup]);

  const results = useMemo(() => {
    const limit = filters.price ?? meta.max;
    const list = products.filter((product) => {
      if (
        query &&
        !searchText(product, categoryLookup, subcategoryLookup).includes(query)
      )
        return false;
      if (
        filters.category !== "All" &&
        categoryOf(product, categoryLookup) !== filters.category
      )
        return false;
      if (
        filters.subcategory !== "All" &&
        subcategoryOf(product, subcategoryLookup) !== filters.subcategory
      )
        return false;
      if (filters.brand !== "All" && displayBrand(product) !== filters.brand)
        return false;
      if (limit > 0 && pricing(product).price > limit) return false;
      if (filters.inStockOnly && !stockOf(product).inStock) return false;
      if (filters.offersOnly && !pricing(product).saving) return false;
      if (
        filters.rating > 0 &&
        (getProductReviewStats(product).ratingValue || 0) < filters.rating
      )
        return false;
      return true;
    });
    const score = {
      popular: (p) => -(popularity.get(productKey(p)) || 0),
      "price-low": (p) => pricing(p).price,
      "price-high": (p) => -pricing(p).price,
      rating: (p) => -(getProductReviewStats(p).ratingValue || 0),
      saving: (p) => -pricing(p).saving,
    }[sortBy];
    return score ? [...list].sort((a, b) => score(a) - score(b)) : list;
  }, [
    products,
    filters,
    query,
    meta.max,
    sortBy,
    popularity,
    categoryLookup,
    subcategoryLookup,
  ]);

  const tabs = useMemo(
    () => [
      { value: "All", label: "All", count: products.length },
      ...[...meta.categories.entries()]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .map(([value, count]) => ({
          value,
          label: prettyLabel(value),
          count,
        })),
    ],
    [meta.categories, products.length],
  );

  const subTabs = useMemo(() => {
    if (filters.category === "All") return [];
    return [...meta.subcategories.entries()]
      .filter(([key]) => key.startsWith(`${filters.category}|`))
      .map(([key, count]) => ({ value: key.split("|")[1], count }));
  }, [filters.category, meta.subcategories]);

  const activeCount = [
    filters.subcategory !== "All",
    filters.brand !== "All",
    filters.price !== null && filters.price < meta.max,
    filters.inStockOnly,
    filters.offersOnly,
    filters.rating > 0,
  ].filter(Boolean).length;

  const setFilter = (key, value) =>
    setFilters((previous) => ({
      ...previous,
      [key]: value,
      ...(key === "category" ? { subcategory: "All" } : null),
    }));

  const reset = () => setFilters(DEFAULT_FILTERS);

  const refetch = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await ProductServiceOperations.AllProducts();
      const list = Array.isArray(response?.data?.data)
        ? response.data.data
        : [];
      setProducts(list);
      if (!list.length) setError("No products are available at the moment.");
    } catch {
      setError(
        "We couldn’t load the catalogue. Please refresh or try again shortly.",
      );
    } finally {
      setLoading(false);
    }
  };

  const openQuick = (product) => setQuick({ open: true, product });
  const closeQuick = () => setQuick((state) => ({ ...state, open: false }));
  const askAboutProduct = (product) => {
    closeQuick();
    // After the sheet has handed focus back, so the assistant takes it next.
    window.setTimeout(
      () => openAssistant(productAssistantPrompt(product)),
      260,
    );
  };

  // Products in order, with the Ask Aqua tile after the fifth in the grid (or
  // last in the list) so help appears where a shopper starts comparing.
  const entries = useMemo(() => {
    const list = results.map((product, index) => ({
      key: productKey(product, index),
      product,
    }));
    const at = view === "grid" ? Math.min(5, list.length) : list.length;
    list.splice(at, 0, { key: "ask-aqua", ask: true });
    return list;
  }, [results, view]);

  const headline =
    filters.category === "All"
      ? "The complete collection"
      : prettyLabel(filters.category);

  const askTile = (
    <AskAquaTile
      available={assistantAvailable}
      onAsk={(question) => openAssistant(question, { autoSend: true })}
    />
  );

  return (
    <AquaLayout path="shop" productListData={initialProducts} allowPageSticky>
      <MotionConfig reducedMotion="user">
        <div
          data-aqua-preserve-surface
          className={`aq-showroom relative min-h-screen overflow-x-clip px-3 pt-2 sm:px-5 lg:px-8 ${
            actions.compareList.length ? "pb-44 sm:pb-32" : "pb-28 sm:pb-16"
          }`}
        >
          <div className="mx-auto max-w-[1360px]">
            {/* Introduction and social proof: one row on desktop, stacked on phones. */}
            <motion.header
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: EASE }}
              className="grid gap-6 pb-6 pt-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,560px)] lg:items-center lg:gap-10 lg:pb-8 lg:pt-8"
            >
              <div className="max-w-2xl">
                <p className="text-[13px] font-medium text-[var(--aq-teal-ink)]">
                  Aquakart showroom · Hyderabad
                </p>
                <h1 className="mt-2 font-[family-name:var(--font-bricolage)] text-[32px] font-semibold leading-[1.05] tracking-[-0.035em] text-[var(--aq-navy)] sm:text-[44px]">
                  Water softeners, purifiers and filters, chosen for your home
                </h1>
                <p className="mt-3 max-w-xl text-[15px] leading-6 text-[var(--aq-ink-2)]">
                  {products.length} products from{" "}
                  {meta.brands.join(", ") || "leading brands"}
                  {meta.max
                    ? `, from ${formatINR(meta.min)} to ${formatINR(meta.max)}`
                    : ""}
                  . Installed and serviced by Aquakart.
                </p>
              </div>
              <MostChosen
                status={demand.status}
                rows={chosenRows}
                days={demand.result?.feed?.days || PURCHASE_DAYS}
                limit={4}
              />
            </motion.header>

            <CouponStrip className="mb-5" />

            {/* Find: collections, search, sort, layout, filters. */}
            <div className="aq-toolbar sticky top-[76px] z-30 -mx-3 mb-4 bg-[var(--aq-ivory)] px-3 py-2 shadow-[0_1px_0_var(--aq-line)] before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-4 before:bg-[var(--aq-ivory)] sm:top-[92px] sm:-mx-5 sm:px-5 lg:-mx-8 lg:px-8">
              <div className="mx-auto flex max-w-[1360px] items-center gap-2">
                <div
                  className={`min-w-0 flex-1 ${searchOpen ? "hidden md:block" : ""}`}
                >
                  <CollectionTabs
                    items={tabs}
                    value={filters.category}
                    onChange={(value) => setFilter("category", value)}
                  />
                </div>

                {/* Search: always open from md; an icon that expands on phones. */}
                <motion.label
                  layout
                  transition={{ duration: 0.28, ease: EASE }}
                  className={`relative h-10 items-center ${
                    searchOpen ? "flex flex-1" : "hidden"
                  } md:flex md:w-[240px] md:flex-none lg:w-[280px]`}
                >
                  <span className="sr-only">Search the showroom</span>
                  <Search
                    size={16}
                    className="pointer-events-none absolute left-3.5 text-[var(--aq-ink-3)]"
                    aria-hidden="true"
                  />
                  <input
                    ref={searchRef}
                    type="search"
                    value={filters.query}
                    onChange={(event) => setFilter("query", event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Escape" && searchOpen) {
                        setSearchOpen(false);
                      }
                    }}
                    placeholder="Search softeners, RO, filters…"
                    className="h-10 w-full rounded-full bg-[var(--aq-paper)] pl-10 pr-9 text-[14px] text-[var(--aq-navy)] outline-none ring-1 ring-[var(--aq-line)] transition placeholder:text-[var(--aq-ink-3)] focus:ring-2 focus:ring-[var(--aq-teal)]"
                  />
                  {filters.query || searchOpen ? (
                    <button
                      type="button"
                      onClick={() => {
                        setFilter("query", "");
                        setSearchOpen(false);
                      }}
                      aria-label={
                        filters.query ? "Clear search" : "Close search"
                      }
                      className="absolute right-1 grid h-8 w-8 place-items-center rounded-full text-[var(--aq-ink-2)] hover:bg-[var(--aq-frame)]"
                    >
                      <X size={15} />
                    </button>
                  ) : null}
                </motion.label>
                {searchOpen ? null : (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchOpen(true);
                      requestAnimationFrame(() =>
                        searchRef.current?.focus({ preventScroll: true }),
                      );
                    }}
                    aria-label="Search the showroom"
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--aq-paper)] text-[var(--aq-navy)] ring-1 ring-[var(--aq-line)] md:hidden"
                  >
                    <Search size={17} />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setFiltersOpen(true)}
                  aria-label={`Open filters${activeCount ? `, ${activeCount} active` : ""}`}
                  aria-expanded={filtersOpen}
                  className="relative inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-[var(--aq-paper)] px-3 text-[13px] font-semibold text-[var(--aq-navy)] ring-1 ring-[var(--aq-line)] transition hover:ring-[var(--aq-ink-3)] sm:px-4"
                >
                  <SlidersHorizontal size={16} />
                  <span className="hidden sm:inline">Filters</span>
                  {activeCount ? (
                    <span className="grid h-5 min-w-5 place-items-center rounded-full bg-[var(--aq-teal)] px-1 text-[11px] text-white tabular-nums">
                      {activeCount}
                    </span>
                  ) : null}
                </button>
                <button
                  type="button"
                  onClick={() => openAssistant("")}
                  disabled={!assistantAvailable}
                  className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-[var(--aq-navy)] px-3 text-[13px] font-semibold text-white transition hover:bg-[#1a2c46] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)] focus-visible:ring-offset-2 disabled:opacity-50 sm:px-4"
                >
                  <MessageCircle size={16} aria-hidden="true" />
                  <span className="sr-only sm:not-sr-only">Ask Aqua</span>
                </button>
              </div>
            </div>

            {/* Discover: subcategories of the chosen collection. */}
            <AnimatePresence initial={false}>
              {subTabs.length ? (
                <motion.div
                  key={filters.category}
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.24, ease: EASE }}
                  className="overflow-hidden"
                >
                  <div className="flex flex-wrap gap-2 pb-4">
                    {[{ value: "All", count: null }, ...subTabs].map((sub) => {
                      const active = filters.subcategory === sub.value;
                      return (
                        <button
                          key={sub.value}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setFilter("subcategory", sub.value)}
                          className={`h-9 rounded-full px-3.5 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)] ${
                            active
                              ? "bg-[var(--aq-teal-soft)] font-semibold text-[var(--aq-teal-ink)]"
                              : "text-[var(--aq-ink-2)] ring-1 ring-[var(--aq-line)] hover:text-[var(--aq-navy)]"
                          }`}
                        >
                          {sub.value === "All"
                            ? `All ${prettyLabel(filters.category).toLowerCase()}`
                            : prettyLabel(sub.value)}
                          {sub.count ? (
                            <span className="ml-1 text-[var(--aq-ink-3)] tabular-nums">
                              {sub.count}
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>

            {/* Results header: what is showing, how it is ordered and laid out. */}
            <div className="mb-4 flex items-center justify-between gap-3 sm:items-end">
              <div className="min-w-0">
                <h2 className="sr-only truncate font-[family-name:var(--font-bricolage)] text-[22px] sm:not-sr-only sm:block font-semibold tracking-[-0.02em] text-[var(--aq-navy)] sm:text-[26px]">
                  {headline}
                </h2>
                <p
                  aria-live="polite"
                  className="text-[13px] text-[var(--aq-ink-2)] tabular-nums"
                >
                  {results.length} of {products.length} products
                  {activeCount || filters.query ? (
                    <button
                      type="button"
                      onClick={reset}
                      className="ml-2 font-semibold text-[var(--aq-teal-ink)] hover:underline"
                    >
                      Clear all
                    </button>
                  ) : null}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <label className="relative">
                  <span className="sr-only">Sort products</span>
                  <select
                    value={sortBy}
                    onChange={(event) => setSortBy(event.target.value)}
                    className="h-10 appearance-none rounded-full bg-transparent pl-3 pr-8 text-[13px] font-semibold text-[var(--aq-navy)] ring-1 ring-[var(--aq-line)] focus:outline-none focus:ring-2 focus:ring-[var(--aq-teal)]"
                  >
                    {SORTS.map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={14}
                    aria-hidden="true"
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[var(--aq-ink-2)]"
                  />
                </label>
                <div
                  role="group"
                  aria-label="Layout"
                  className="hidden h-10 items-center rounded-full p-1 ring-1 ring-[var(--aq-line)] sm:flex"
                >
                  {[
                    ["grid", "Grid view", Grid2X2],
                    ["list", "List view", List],
                  ].map(([mode, label, Icon]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setView(mode)}
                      aria-pressed={view === mode}
                      aria-label={label}
                      className={`relative grid h-8 w-8 place-items-center rounded-full transition-colors ${
                        view === mode
                          ? "text-white"
                          : "text-[var(--aq-ink-2)] hover:text-[var(--aq-navy)]"
                      }`}
                    >
                      {view === mode ? (
                        <motion.span
                          layoutId="aq-view-pill"
                          aria-hidden="true"
                          transition={{
                            type: "spring",
                            stiffness: 460,
                            damping: 40,
                          }}
                          className="absolute inset-0 rounded-full bg-[var(--aq-navy)]"
                        />
                      ) : null}
                      <Icon size={15} className="relative" />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {loading ? (
              <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-5 xl:grid-cols-4">
                {Array.from({ length: 8 }).map((_, index) => (
                  <div key={index}>
                    <div className="aqua-shimmer-block aspect-[4/5] rounded-[14px]" />
                    <div className="aqua-shimmer-block mt-3 h-3 w-1/2 rounded" />
                    <div className="aqua-shimmer-block mt-2 h-4 w-4/5 rounded" />
                  </div>
                ))}
              </div>
            ) : error ? (
              <div className="flex min-h-[40vh] flex-col items-center justify-center rounded-[18px] bg-[var(--aq-paper)] p-8 text-center">
                <h2 className="font-[family-name:var(--font-bricolage)] text-[22px] font-semibold">
                  The showroom needs a moment
                </h2>
                <p className="mt-2 max-w-md text-[14px] text-[var(--aq-ink-2)]">
                  {error}
                </p>
                <button
                  type="button"
                  onClick={refetch}
                  className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-[var(--aq-navy)] px-5 text-[13px] font-semibold text-white"
                >
                  <RotateCcw size={15} /> Try again
                </button>
              </div>
            ) : results.length ? (
              <AnimatePresence mode="wait" initial={false}>
                <motion.ul
                  key={view}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.16 }}
                  className={
                    view === "grid"
                      ? "grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-5 sm:gap-y-10 xl:grid-cols-4"
                      : "flex flex-col gap-3"
                  }
                >
                  <AnimatePresence initial={false} mode="popLayout">
                    {entries.map((entry, index) => (
                      <motion.li
                        key={entry.key}
                        layout="position"
                        initial={{ opacity: 0, y: 14 }}
                        animate={{
                          opacity: 1,
                          y: 0,
                          transition: {
                            duration: 0.4,
                            ease: EASE,
                            delay: Math.min(index, 7) * 0.035,
                          },
                        }}
                        exit={{
                          opacity: 0,
                          scale: 0.97,
                          transition: { duration: 0.16, ease: [0.4, 0, 1, 1] },
                        }}
                        transition={{ layout: { duration: 0.38, ease: EASE } }}
                        className={
                          entry.ask && view === "grid"
                            ? "col-span-2 min-w-0 sm:col-span-1"
                            : "min-w-0"
                        }
                      >
                        {entry.ask ? (
                          askTile
                        ) : (
                          <ShowroomCard
                            product={entry.product}
                            view={view}
                            priority={index < 4}
                            subcategory={subcategoryOf(
                              entry.product,
                              subcategoryLookup,
                            )}
                            actions={actions}
                            onQuickView={openQuick}
                          />
                        )}
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </motion.ul>
              </AnimatePresence>
            ) : (
              <div className="flex min-h-[36vh] flex-col items-center justify-center rounded-[18px] bg-[var(--aq-paper)] p-8 text-center">
                <h3 className="font-[family-name:var(--font-bricolage)] text-[20px] font-semibold">
                  Nothing matches yet
                </h3>
                <p className="mt-2 max-w-sm text-[14px] text-[var(--aq-ink-2)]">
                  Try a wider budget or another collection, or ask Aqua what
                  suits your water.
                </p>
                <button
                  type="button"
                  onClick={reset}
                  className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-[var(--aq-navy)] px-5 text-[13px] font-semibold text-white"
                >
                  <RotateCcw size={15} /> Show everything
                </button>
              </div>
            )}

            <div className="mt-14 border-t border-[var(--aq-line)] pt-8">
              <RecentlyInstalled
                status={demand.status}
                rows={recentRows}
                now={now}
              />
            </div>
          </div>

          <CompareTray
            items={actions.compareList}
            onRemove={actions.removeFromCompare}
          />
          <QuickView
            open={quick.open}
            product={quick.product}
            subcategory={subcategoryOf(quick.product, subcategoryLookup)}
            actions={actions}
            onClose={closeQuick}
            onAskAqua={askAboutProduct}
          />
          <FilterSheet
            open={filtersOpen}
            onClose={() => setFiltersOpen(false)}
            onReset={reset}
            resultCount={results.length}
          >
            <ShopFiltersPanel
              filters={filters}
              onFilterChange={setFilter}
              categoryOptions={[...meta.categories.keys()].sort()}
              subcategoryOptions={[
                ...new Set(
                  [...meta.subcategories.keys()].map(
                    (key) => key.split("|")[1],
                  ),
                ),
              ].sort()}
              brandOptions={meta.brands}
              priceRange={{
                min: meta.min,
                max: meta.max,
                value: filters.price ?? meta.max,
              }}
            />
          </FilterSheet>
        </div>
      </MotionConfig>
    </AquaLayout>
  );
};

export default ShowroomPage;
