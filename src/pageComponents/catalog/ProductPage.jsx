// Product detail page. Every fact comes from the product record: its
// description (parsed into specifications, notes and guidance), price, stock,
// reviews and reminder policy, plus the blogs and products the catalogue
// links to it. Where the record has nothing (warranty, videos), nothing shows.

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/router";
import {
  AnimatePresence,
  LayoutGroup,
  MotionConfig,
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
} from "framer-motion";
import {
  BellRing,
  Check,
  GitCompareArrows,
  Heart,
  MessageCircle,
  PhoneCall,
  Share2,
  ShoppingBag,
  Wrench,
  Cog,
  Droplets,
} from "lucide-react";
import AquaLayout from "@/components/Layout/Layout";
import LazyImage from "@/components/image/LazyImage";
import InDemandBadge from "@/components/demand/InDemandBadge";
import ProductReviews from "@/components/reviews/ProductReviews";
import AquaEnquireForm from "@/components/common/commonDialogs/enquireForm";
import AquaToast from "@/components/reusables/react-toastify";
import CompareTray from "@/pageComponents/showroom/CompareTray";
import useShowroomActions from "@/pageComponents/showroom/useShowroomActions";
import { Price, Rating } from "@/pageComponents/showroom/ShowroomCard";
import {
  displayBrand,
  displayTitle,
  photosOf,
  prettyLabel,
  pricing,
  formatINR,
} from "@/pageComponents/showroom/catalog";
import ProductServiceOperations from "@/services/products";
import useAssistant, { productAssistantPrompt } from "@/utils/assistant";
import {
  guidanceOf,
  modelOf,
  parseDescription,
  specHighlights,
  suitabilityOf,
  visibleSpecs,
} from "@/utils/catalogContent";
import ProductGallery from "./ProductGallery";
import ProductARSection from "@/components/ar/ProductARSection";
import { productAr } from "@/utils/productAr";
import { flyToCart } from "@/pageComponents/showroom/flyToCart";
import {
  Breadcrumbs,
  EASE,
  FaqList,
  GuideCard,
  ProductRail,
  Reveal,
  SectionHeader,
  SPRING,
  SpecCompare,
  TextLink,
} from "./parts";

const noopSubscribe = () => () => {};
const useIsClient = () =>
  useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );

const SECTIONS = [
  ["overview", "Overview"],
  ["specifications", "Specifications"],
  ["ownership", "Installation & care"],
  ["reviews", "Reviews"],
  ["compare", "Compare"],
  ["faqs", "FAQs"],
  ["guides", "Guides"],
];

/** In-page section tabs; the highlight follows the section in view. */
/** A hairline under the section tabs that fills as the page is read. */
const ReadingProgress = () => {
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 260,
    damping: 40,
    restDelta: 0.001,
  });
  return (
    <motion.span
      aria-hidden="true"
      style={{ scaleX: reduced ? scrollYProgress : scaleX }}
      className="absolute inset-x-0 bottom-0 h-[2px] origin-left bg-[var(--aq-teal)]"
    />
  );
};

const SectionTabs = ({ sections }) => {
  const [active, setActive] = useState(sections[0]?.[0]);
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-140px 0px -60% 0px" },
    );
    for (const [id] of sections) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [sections]);
  return (
    <nav
      aria-label="On this page"
      className="sticky top-[76px] z-30 -mx-4 mt-12 bg-[var(--aq-ivory)]/95 px-4 py-2 shadow-[0_1px_0_var(--aq-line)] sm:top-[92px] sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8"
    >
      <LayoutGroup id="product-sections">
        <ul className="flex gap-1 overflow-x-auto [scrollbar-width:none]">
          {sections.map(([id, label]) => (
            <li key={id} className="shrink-0">
              <a
                href={`#${id}`}
                aria-current={active === id ? "true" : undefined}
                className={`relative block rounded-full px-3.5 py-2 text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)] ${active === id ? "text-white" : "text-[var(--aq-ink-2)] hover:text-[var(--aq-navy)]"}`}
              >
                {active === id ? (
                  <motion.span
                    layoutId="section-pill"
                    transition={SPRING}
                    className="absolute inset-0 rounded-full bg-[var(--aq-navy)]"
                  />
                ) : null}
                <span className="relative">{label}</span>
              </a>
            </li>
          ))}
        </ul>
      </LayoutGroup>
      <ReadingProgress />
    </nav>
  );
};

/** Price and the two purchase actions, kept on screen once the buy box scrolls away. */
const StickyPurchaseBar = ({
  product,
  image,
  title,
  visible,
  inCart,
  inStock,
  onCart,
  onBuyNow,
}) => {
  const isClient = useIsClient();
  const reduced = useReducedMotion();
  if (!isClient) return null;
  const { price, mrp } = pricing(product);
  return createPortal(
    <AnimatePresence>
      {visible ? (
        <motion.aside
          key="purchase"
          aria-label="Purchase this product"
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: 24 }}
          animate={{
            opacity: 1,
            y: 0,
            transition: { duration: 0.32, ease: [0.32, 0.72, 0, 1] },
          }}
          exit={{
            opacity: 0,
            y: reduced ? 0 : 24,
            transition: { duration: 0.2 },
          }}
          className="pointer-events-none fixed inset-x-0 bottom-[calc(4.8rem+env(safe-area-inset-bottom))] z-[90] px-3 sm:bottom-5 sm:px-5"
        >
          <div className="pointer-events-auto mx-auto flex max-w-3xl items-center gap-2 rounded-ak-card bg-[var(--aq-paper)] p-2 shadow-[var(--ak-shadow-3)] ring-1 ring-[var(--aq-line)] sm:gap-3 sm:p-2.5">
            <span className="relative hidden h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[var(--aq-frame)] sm:block">
              <LazyImage
                src={image}
                alt=""
                fill
                sizes="48px"
                className="absolute inset-0"
                imgClassName="object-contain p-1 mix-blend-multiply"
              />
            </span>
            <div className="min-w-0 flex-1 pl-2 sm:pl-0">
              <p className="hidden truncate text-[12px] text-[var(--aq-ink-2)] sm:block">
                {title}
              </p>
              <p className="flex items-baseline gap-2">
                <span className="font-[family-name:var(--font-bricolage)] text-[17px] font-semibold tabular-nums text-[var(--aq-navy)] sm:text-[19px]">
                  {formatINR(price)}
                </span>
                {mrp ? (
                  <span className="text-[12px] tabular-nums text-[var(--aq-ink-3)] line-through">
                    {formatINR(mrp)}
                  </span>
                ) : null}
              </p>
            </div>
            <button
              type="button"
              onClick={onCart}
              disabled={!inStock && !inCart}
              aria-pressed={inCart}
              className={`inline-flex h-11 items-center justify-center gap-1.5 rounded-full px-4 text-[13px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)] disabled:opacity-45 active:scale-[0.98] sm:px-5 ${inCart ? "bg-[var(--aq-teal-soft)] text-[var(--aq-teal-ink)]" : "bg-[var(--aq-frame)] text-[var(--aq-navy)] hover:bg-[var(--ak-canvas-2)]"}`}
            >
              {inCart ? (
                <Check size={16} aria-hidden="true" />
              ) : (
                <ShoppingBag size={16} aria-hidden="true" />
              )}
              {inCart ? "In cart" : "Add"}
            </button>
            <button
              type="button"
              onClick={onBuyNow}
              disabled={!inStock}
              className="inline-flex h-11 items-center justify-center rounded-full bg-[var(--aq-navy)] px-5 text-[13px] font-semibold text-white transition hover:bg-[#1a2c46] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)] focus-visible:ring-offset-2 disabled:opacity-45 active:scale-[0.98]"
            >
              Buy now
            </button>
          </div>
        </motion.aside>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
};

const GuidanceColumn = ({
  icon: Icon,
  title,
  items = [],
  notes = [],
  footer = null,
}) => {
  if (!items.length && !notes.length && !footer) return null;
  return (
    <div className="rounded-ak-card bg-[var(--aq-paper)] p-5 ring-1 ring-[var(--aq-line)] sm:p-6">
      <div className="flex items-center gap-2.5">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--aq-teal-soft)] text-[var(--aq-teal-ink)]">
          <Icon size={18} aria-hidden="true" />
        </span>
        <h3 className="text-[16px] font-semibold text-[var(--aq-navy)]">
          {title}
        </h3>
      </div>
      {items.length ? (
        <ul className="mt-4 space-y-3 text-[14px] leading-6 text-[var(--aq-ink-2)]">
          {items.map((item) => (
            <li key={item} className="flex gap-2.5">
              <span
                aria-hidden="true"
                className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--aq-teal)]"
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {notes.map((note) => (
        <p
          key={note.text}
          className="mt-4 rounded-2xl bg-[var(--aq-frame)] p-3.5 text-[13px] leading-5 text-[var(--aq-navy)]"
        >
          <strong className="font-semibold">{note.label}:</strong> {note.text}
        </p>
      ))}
      {footer}
    </div>
  );
};

const ProductPage = ({
  product,
  related = [],
  stockCount = 0,
  fallbackImage,
  content = null,
}) => {
  const router = useRouter();
  const actions = useShowroomActions();
  const { available: assistantAvailable, openAssistant } = useAssistant();
  const reduced = useReducedMotion();
  const [reviews, setReviews] = useState([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [consultOpen, setConsultOpen] = useState(false);
  const [barVisible, setBarVisible] = useState(false);
  const buyRef = useRef(null);
  const productId = product?._id;

  const fetchReviews = useCallback(async () => {
    if (!productId) return;
    setReviewsLoading(true);
    try {
      const response =
        await ProductServiceOperations.GetProductReviews(productId);
      const payload = response?.data?.data || response?.data || {};
      setReviews(
        Array.isArray(payload)
          ? payload
          : Array.isArray(payload?.reviews)
            ? payload.reviews
            : [],
      );
    } catch (error) {
      console.error("Failed to fetch reviews:", error);
    } finally {
      setReviewsLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => void fetchReviews());
    return () => window.cancelAnimationFrame(frame);
  }, [fetchReviews]);

  // The bar appears once the buy box's actions have scrolled out of view.
  useEffect(() => {
    const target = buyRef.current;
    if (!target || typeof IntersectionObserver === "undefined")
      return undefined;
    const observer = new IntersectionObserver(
      ([entry]) =>
        setBarVisible(
          !entry.isIntersecting && entry.boundingClientRect.top < 0,
        ),
      { threshold: 0 },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  const parsed = useMemo(
    () => parseDescription(product?.description),
    [product?.description],
  );
  const guidance = useMemo(() => guidanceOf(parsed), [parsed]);
  const highlights = useMemo(() => specHighlights(parsed.specs), [parsed]);
  const specs = useMemo(() => visibleSpecs(parsed.specs), [parsed]);
  const suitability = useMemo(() => suitabilityOf(parsed.specs), [parsed]);
  const model = modelOf(parsed.specs);

  const title = displayTitle(product);
  const brand = displayBrand(product);
  const images = photosOf(product).length
    ? photosOf(product)
    : [fallbackImage].filter(Boolean);
  const inStock = stockCount > 0;
  const hasAr = Boolean(productAr(product));
  const inCart = actions.inCart(product);
  const saved = actions.isSaved(product);
  const comparing = actions.inCompare(product);
  const category = product?.category?.title || content?.category?.title || "";
  // Skip a subcategory filed under a different category (a catalogue data error).
  const subRecord =
    product?.subCategory && typeof product.subCategory === "object"
      ? product.subCategory
      : null;
  const subParent = subRecord?.category?._id || subRecord?.category || "";
  const subcategory =
    (subRecord?.title &&
    (!subParent ||
      !product?.category?._id ||
      subParent === product.category._id)
      ? subRecord.title
      : "") ||
    content?.subcategory?.title ||
    "";
  const policy = product?.reminderPolicy || {};
  const relatedProducts = (Array.isArray(related) ? related : [])
    .filter((p) => (p?.slug || p?._id) && p._id !== productId)
    .slice(0, 8);

  const galleryRef = useRef(null);
  // Adding sends a copy of the photo to the cart button (removing does not).
  // From the gallery when it is on screen; otherwise (phones, scrolled) from
  // the button that was pressed, carrying the product photo.
  const toggleCart = (event) => {
    if (!inCart) {
      const stage = galleryRef.current?.querySelector("[data-gallery-stage]");
      const rect = stage?.getBoundingClientRect();
      const onScreen =
        rect && rect.bottom > 80 && rect.top < window.innerHeight;
      flyToCart(onScreen ? stage : event?.currentTarget, {
        imageSrc: images[0],
      });
    }
    actions.toggleCart(product);
  };
  const buyNow = () => {
    if (!inCart) actions.toggleCart(product);
    router.push("/checkout");
  };
  const share = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: product?.title,
          text: `Check out ${product?.title} on Aquakart`,
          url: window.location.href,
        });
        return;
      }
      await navigator.clipboard?.writeText(window.location.href);
      AquaToast({ message: "Link copied", type: "success" });
    } catch {
      // The share sheet was dismissed.
    }
  };

  const crumbs = [
    { name: "Home", href: "/" },
    { name: "Shop", href: "/shop" },
    ...(category
      ? [
          {
            name: prettyLabel(category),
            href: `/category/${encodeURIComponent(category)}`,
          },
        ]
      : []),
    ...(subcategory
      ? [
          {
            name: prettyLabel(subcategory),
            href: `/subcategory/${encodeURIComponent(subcategory)}`,
          },
        ]
      : []),
    { name: title },
  ];

  const hasOwnership =
    guidance.working.length ||
    guidance.installation.length ||
    guidance.maintenance.length ||
    parsed.notes.length ||
    policy.annualService ||
    policy.regeneration?.enabled;
  const sections = SECTIONS.filter(([id]) => {
    if (id === "specifications") return specs.length > 0;
    if (id === "ownership") return hasOwnership;
    if (id === "compare") return Boolean(content?.compare?.rows?.length);
    if (id === "faqs") return Boolean(content?.faqs?.length);
    if (id === "guides") return Boolean(content?.guides?.length);
    return true;
  });

  const iconButton =
    "grid h-11 w-11 shrink-0 place-items-center rounded-full ring-1 ring-[var(--aq-line)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)] active:scale-[0.96]";

  return (
    <AquaLayout allowPageSticky>
      <MotionConfig reducedMotion="user">
        <main
          className={`ak-container pt-2 ${actions.compareList.length ? "pb-52 sm:pb-40" : "pb-36 sm:pb-28"}`}
        >
          <Breadcrumbs items={crumbs} />

          <div className="mt-5 grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-14">
            <div
              ref={galleryRef}
              className={`lg:sticky lg:top-28 lg:self-start ${hasAr ? "lg:row-span-2" : ""}`}
            >
              <ProductGallery images={images} alt={title} />
            </div>

            {/* Right under the photos on phones; under the buy box on desktop. */}
            {hasAr ? (
              <ProductARSection
                product={product}
                title={title}
                image={images[0]}
                className="lg:col-start-2 lg:row-start-2 lg:self-start"
              />
            ) : null}

            <motion.div
              className={hasAr ? "lg:col-start-2 lg:row-start-1" : undefined}
              initial={reduced ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: EASE }}
            >
              <p className="text-[13px] font-medium text-[var(--aq-teal-ink)]">
                {[brand, prettyLabel(subcategory || category)]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <h1 className="ak-title mt-2">{title}</h1>
              {model ? (
                <p className="mt-2 text-[13px] text-[var(--aq-ink-3)]">
                  Model {model}
                </p>
              ) : null}
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                <a
                  href="#reviews"
                  className="rounded hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)]"
                >
                  <Rating product={product} />
                </a>
                <span
                  className={`inline-flex items-center gap-1.5 text-[13px] font-semibold ${inStock ? "text-[var(--aq-teal-ink)]" : "text-[#b42318]"}`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 rounded-full ${inStock ? "bg-[var(--aq-teal)]" : "bg-[#b42318]"}`}
                  />
                  {inStock
                    ? stockCount <= 3
                      ? `Only ${stockCount} left`
                      : "In stock"
                    : "Out of stock"}
                </span>
                <InDemandBadge product={product} />
              </div>

              <div className="mt-5">
                <Price product={product} size="lg" />
              </div>

              {parsed.intro[0] ? (
                <p className="mt-5 line-clamp-3 text-[15px] leading-7 text-[var(--aq-ink-2)]">
                  {parsed.intro[0]}
                </p>
              ) : null}

              {highlights.length ? (
                <dl className="mt-6 grid grid-cols-2 gap-2.5">
                  {highlights.map((spec, index) => (
                    <motion.div
                      key={spec.label}
                      initial={reduced ? false : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        delay: 0.12 + index * 0.05,
                        duration: 0.4,
                        ease: EASE,
                      }}
                      className="rounded-2xl bg-[var(--aq-paper)] p-3.5 ring-1 ring-[var(--aq-line)]"
                    >
                      <dt className="text-[12px] text-[var(--aq-ink-3)]">
                        {spec.label}
                      </dt>
                      <dd className="mt-1 font-[family-name:var(--font-bricolage)] text-[16px] font-semibold leading-snug text-[var(--aq-navy)]">
                        {spec.value}
                      </dd>
                    </motion.div>
                  ))}
                </dl>
              ) : null}

              <div ref={buyRef} className="mt-6 flex gap-2">
                <button
                  type="button"
                  onClick={toggleCart}
                  disabled={!inStock && !inCart}
                  aria-pressed={inCart}
                  className={`inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full text-[14px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)] disabled:opacity-45 active:scale-[0.98] ${inCart ? "bg-[var(--aq-teal-soft)] text-[var(--aq-teal-ink)]" : "bg-[var(--aq-paper)] text-[var(--aq-navy)] ring-1 ring-[var(--aq-line-strong,var(--aq-line))] hover:bg-[var(--aq-frame)]"}`}
                >
                  <AnimatePresence initial={false} mode="popLayout">
                    <motion.span
                      key={inCart ? "in" : "add"}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={SPRING}
                      className="inline-flex items-center gap-2"
                    >
                      {inCart ? (
                        <Check size={17} aria-hidden="true" />
                      ) : (
                        <ShoppingBag size={17} aria-hidden="true" />
                      )}
                      {inCart ? "In cart" : "Add to cart"}
                    </motion.span>
                  </AnimatePresence>
                </button>
                <button
                  type="button"
                  onClick={buyNow}
                  disabled={!inStock}
                  className="inline-flex h-12 flex-1 items-center justify-center rounded-full bg-[var(--aq-navy)] text-[14px] font-semibold text-white transition hover:bg-[#1a2c46] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)] focus-visible:ring-offset-2 disabled:opacity-45 active:scale-[0.98]"
                >
                  Buy now
                </button>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => actions.toggleSaved(product)}
                  aria-pressed={saved}
                  aria-label={
                    saved ? `Remove ${title} from saved` : `Save ${title}`
                  }
                  className={`${iconButton} ${saved ? "bg-orange-50 text-[#c2410c]" : "text-[var(--aq-navy)] hover:bg-[var(--aq-frame)]"}`}
                >
                  <Heart
                    size={18}
                    className={saved ? "fill-current" : ""}
                    aria-hidden="true"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => actions.toggleCompare(product)}
                  aria-pressed={comparing}
                  aria-label={
                    comparing
                      ? `Remove ${title} from compare`
                      : `Add ${title} to compare`
                  }
                  className={`${iconButton} ${comparing ? "bg-[var(--aq-teal-soft)] text-[var(--aq-teal-ink)]" : "text-[var(--aq-navy)] hover:bg-[var(--aq-frame)]"}`}
                >
                  <GitCompareArrows size={18} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={share}
                  aria-label="Share this product"
                  className={`${iconButton} text-[var(--aq-navy)] hover:bg-[var(--aq-frame)]`}
                >
                  <Share2 size={18} aria-hidden="true" />
                </button>
                <span
                  className="mx-1 h-6 w-px bg-[var(--aq-line)]"
                  aria-hidden="true"
                />
                <button
                  type="button"
                  onClick={() => setConsultOpen(true)}
                  className="inline-flex h-11 items-center gap-2 rounded-full px-3 text-[13px] font-semibold text-[var(--aq-navy)] hover:bg-[var(--aq-frame)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)]"
                >
                  <PhoneCall size={16} aria-hidden="true" />
                  Check suitability
                </button>
                <button
                  type="button"
                  onClick={() => openAssistant(productAssistantPrompt(product))}
                  disabled={!assistantAvailable}
                  className="inline-flex h-11 items-center gap-2 rounded-full px-3 text-[13px] font-semibold text-[var(--aq-navy)] hover:bg-[var(--aq-frame)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)] disabled:opacity-50"
                >
                  <MessageCircle size={16} aria-hidden="true" />
                  Ask Aqua
                </button>
              </div>

              {guidance.installNotes[0] || policy.annualService ? (
                <ul className="mt-6 space-y-2.5 border-t border-[var(--aq-line)] pt-5 text-[13px] leading-5 text-[var(--aq-ink-2)]">
                  {guidance.installNotes[0] ? (
                    <li className="flex gap-2.5">
                      <Wrench
                        size={16}
                        className="mt-0.5 shrink-0 text-[var(--aq-teal-ink)]"
                        aria-hidden="true"
                      />
                      <span>{guidance.installNotes[0].text}</span>
                    </li>
                  ) : null}
                  {policy.annualService ? (
                    <li className="flex gap-2.5">
                      <BellRing
                        size={16}
                        className="mt-0.5 shrink-0 text-[var(--aq-teal-ink)]"
                        aria-hidden="true"
                      />
                      <span>
                        Aquakart reminds you when the annual service is due.
                      </span>
                    </li>
                  ) : null}
                </ul>
              ) : null}
            </motion.div>
          </div>

          <SectionTabs sections={sections} />

          {/* Overview: the description's own copy, benefits and suitability. */}
          <Reveal
            id="overview"
            className="mt-10 grid scroll-mt-40 gap-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-12"
            aria-labelledby="overview-title"
          >
            <div>
              <SectionHeader
                id="overview-title"
                kicker="Overview"
                title={`About the ${title}`}
              />
              <div className="max-w-[68ch] space-y-4 text-[15px] leading-7 text-[var(--aq-ink-2)]">
                {[...parsed.intro, ...parsed.extra].map((para) => (
                  <p key={para}>{para}</p>
                ))}
                {parsed.sections.map((section, index) => (
                  <div key={`${section.heading}-${index}`}>
                    {section.heading ? (
                      <h3 className="mb-2 text-[16px] font-semibold text-[var(--aq-navy)]">
                        {section.heading.replace(/:$/, "")}
                      </h3>
                    ) : null}
                    {section.paragraphs.map((para) => (
                      <p key={para} className="mb-3">
                        {para}
                      </p>
                    ))}
                    {section.bullets.length ? (
                      <ul className="grid gap-2 sm:grid-cols-2">
                        {section.bullets.map((bullet) => (
                          <li
                            key={bullet}
                            className="flex gap-2 text-[14px] leading-6"
                          >
                            <Check
                              size={16}
                              className="mt-1 shrink-0 text-[var(--aq-teal)]"
                              aria-hidden="true"
                            />
                            {bullet}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
            {suitability.length ? (
              <aside
                aria-labelledby="fit-title"
                className="self-start rounded-ak-card bg-[var(--aq-navy)] p-5 text-white sm:p-6"
              >
                <h3 id="fit-title" className="text-[16px] font-semibold">
                  Capacity and suitability
                </h3>
                <dl className="mt-4 space-y-4">
                  {[
                    ...suitability,
                    ...highlights
                      .filter((h) => !suitability.includes(h))
                      .slice(0, 2),
                  ].map((spec) => (
                    <div key={spec.label}>
                      <dt className="text-[12px] text-white/65">
                        {spec.label}
                      </dt>
                      <dd className="mt-0.5 text-[15px] font-medium leading-snug">
                        {spec.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </aside>
            ) : null}
          </Reveal>

          {specs.length ? (
            <Reveal
              id="specifications"
              className="mt-16 scroll-mt-40"
              aria-labelledby="specs-title"
            >
              <SectionHeader
                id="specs-title"
                kicker="Specifications"
                title="Technical details"
              >
                As listed by Aquakart for this model.
              </SectionHeader>
              <dl
                className="grid overflow-hidden rounded-ak-card bg-[var(--aq-line)] ring-1 ring-[var(--aq-line)] sm:grid-cols-2"
                style={{ gap: 1 }}
              >
                {specs.map((spec) => (
                  <div
                    key={spec.label}
                    className="bg-[var(--aq-paper)] px-4 py-3.5 sm:px-5"
                  >
                    <dt className="text-[12px] text-[var(--aq-ink-3)]">
                      {spec.label}
                    </dt>
                    <dd className="mt-0.5 text-[15px] font-medium text-[var(--aq-navy)]">
                      {spec.value}
                    </dd>
                  </div>
                ))}
                {specs.length % 2 ? (
                  <div
                    className="hidden bg-[var(--aq-paper)] sm:block"
                    aria-hidden="true"
                  />
                ) : null}
              </dl>
            </Reveal>
          ) : null}

          {hasOwnership ? (
            <Reveal
              id="ownership"
              className="mt-16 scroll-mt-40"
              aria-labelledby="ownership-title"
            >
              <SectionHeader
                id="ownership-title"
                kicker="Ownership"
                title="How it works, installation and care"
              >
                Taken from this product’s listing. Ask our team about your site
                before installation.
              </SectionHeader>
              <div className="grid gap-4 md:grid-cols-3">
                <GuidanceColumn
                  icon={Droplets}
                  title="How it works"
                  items={guidance.working}
                />
                <GuidanceColumn
                  icon={Wrench}
                  title="Installation"
                  items={guidance.installation}
                  notes={guidance.installNotes}
                />
                <GuidanceColumn
                  icon={Cog}
                  title="Maintenance"
                  items={guidance.maintenance}
                  notes={guidance.otherNotes}
                  footer={
                    policy.annualService || policy.regeneration?.enabled ? (
                      <p className="mt-4 flex gap-2.5 text-[13px] leading-5 text-[var(--aq-ink-2)]">
                        <BellRing
                          size={16}
                          className="mt-0.5 shrink-0 text-[var(--aq-teal-ink)]"
                          aria-hidden="true"
                        />
                        {[
                          policy.regeneration?.enabled ? "regeneration" : "",
                          policy.annualService ? "annual service" : "",
                        ]
                          .filter(Boolean)
                          .join(" and ")
                          .replace(/^./, (c) => c.toUpperCase())}{" "}
                        reminders from Aquakart.
                      </p>
                    ) : null
                  }
                />
              </div>
            </Reveal>
          ) : null}

          <section
            id="reviews"
            className="mt-16 scroll-mt-40"
            aria-label="Customer reviews"
          >
            <ProductReviews
              productId={productId}
              reviews={reviews}
              loading={reviewsLoading}
              onReviewsChange={fetchReviews}
            />
          </section>

          {content?.compare?.rows?.length ? (
            <Reveal
              id="compare"
              className="mt-16 scroll-mt-40"
              aria-labelledby="compare-title"
            >
              <SectionHeader
                id="compare-title"
                kicker="Compare"
                title="How it compares"
                action={
                  actions.compareList.length ? (
                    <TextLink href="/compare">
                      Open your comparison ({actions.compareList.length})
                    </TextLink>
                  ) : null
                }
              >
                Nearest models in{" "}
                {prettyLabel(category).toLowerCase() || "this category"} by
                price, from their listed specifications.
              </SectionHeader>
              <SpecCompare
                products={content.compare.products}
                rows={content.compare.rows}
                currentId={productId}
              />
            </Reveal>
          ) : null}

          {content?.faqs?.length ? (
            <Reveal
              id="faqs"
              className="mt-16 scroll-mt-40"
              aria-labelledby="faq-title"
            >
              <SectionHeader
                id="faq-title"
                kicker="Questions"
                title="Frequently asked"
              />
              <FaqList faqs={content.faqs} />
            </Reveal>
          ) : null}

          {content?.guides?.length ? (
            <Reveal
              id="guides"
              className="mt-16 scroll-mt-40"
              aria-labelledby="guides-title"
            >
              <SectionHeader
                id="guides-title"
                kicker="Guides"
                title="Learn more"
                action={<TextLink href="/blogs">All guides</TextLink>}
              />
              <ul className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:px-0 lg:grid-cols-3">
                {content.guides.map((blog) => (
                  <li
                    key={blog.slug}
                    className="w-[80%] shrink-0 snap-start sm:w-auto"
                  >
                    <GuideCard blog={blog} />
                  </li>
                ))}
              </ul>
            </Reveal>
          ) : null}

          {content?.complements?.length ? (
            <Reveal className="mt-16" aria-labelledby="pairs-title">
              <SectionHeader
                id="pairs-title"
                kicker="Complete the system"
                title="Pairs well with"
              />
              <ProductRail
                products={content.complements}
                label="Products that pair well"
              />
            </Reveal>
          ) : null}

          {relatedProducts.length ? (
            <Reveal className="mt-16" aria-labelledby="related-title">
              <SectionHeader
                id="related-title"
                kicker="More like this"
                title="Similar products"
              />
              <ProductRail
                products={relatedProducts.slice(0, 4)}
                label="Similar products"
              />
            </Reveal>
          ) : null}
        </main>

        <StickyPurchaseBar
          product={product}
          image={images[0]}
          title={title}
          visible={barVisible}
          inCart={inCart}
          inStock={inStock}
          onCart={toggleCart}
          onBuyNow={buyNow}
        />
        <CompareTray
          items={actions.compareList}
          onRemove={actions.removeFromCompare}
        />
        <AquaEnquireForm
          open={consultOpen}
          close={() => setConsultOpen(false)}
          mode="product"
          product={product}
          source="product_page"
          title="Check product suitability"
          defaultMessage={`I want to confirm whether ${product?.title || "this product"} is right for my water and installation.`}
        />
      </MotionConfig>
    </AquaLayout>
  );
};

export default ProductPage;
