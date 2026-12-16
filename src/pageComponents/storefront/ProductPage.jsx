import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  ArrowsRightLeftIcon,
  ChatBubbleLeftEllipsisIcon,
  HeartIcon,
  PhoneIcon,
  ShareIcon,
  ShoppingBagIcon,
} from "@heroicons/react/24/outline";

import AquaEnquireForm from "@/components/common/commonDialogs/enquireForm";
import { useDemandFeed } from "@/components/demand/useDemandFeed";
import AquaLayout from "@/components/Layout/Layout";
import useAssistant, { productAssistantPrompt } from "@/utils/assistant";
import { productTrail } from "@/utils/catalogSeo";
import { trendingEntryFor, trendingLine } from "@/utils/demandFeed";

import FlowDrawing, { FLOW_STEPS, hasFlow } from "./FlowDrawing";
import Reviews from "./Reviews";
import {
  alternativesOf,
  collectionHref,
  collectionName,
  formatInr,
  productView,
} from "./catalog";
import {
  CompareTable,
  Crumbs,
  Guides,
  Price,
  ProductCard,
  ProductImage,
  cx,
  useCartState,
} from "./ui";
import s from "./storefront.module.css";

const HIGHLIGHT_KEYS = [
  ["resin", "Resin"],
  ["flow", "Flow"],
  ["mounting", "Mounting"],
  ["power", "Power"],
];

const useActiveSection = (ids) => {
  const [active, setActive] = useState(ids[0]);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-140px 0px -55% 0px" },
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [ids]);
  return active;
};

// "In demand" when the product is among the site-wide most bought; nothing
// otherwise. Same feed as before, in the page's quiet type.
function DemandNote({ product }) {
  const { status, result } = useDemandFeed({ enabled: Boolean(product) });
  const entry =
    status === "ready" ? trendingEntryFor(product, result.feed) : null;
  if (!entry) return null;
  return (
    <p className={s.demandNote}>
      In demand · {trendingLine(entry, result.feed.days)}
    </p>
  );
}

const list = (value) => (Array.isArray(value) ? value : []);

export default function ProductPage({
  product,
  collections,
  related,
  complementary,
  guides,
  reviews,
  reviewSummary,
}) {
  const router = useRouter();
  const dispatch = useDispatch();
  const { available: assistantAvailable, openAssistant } = useAssistant();
  const view = useMemo(
    () => productView(product, { reviews, summary: reviewSummary }),
    [product, reviews, reviewSummary],
  );
  const relatedViews = useMemo(
    () => list(related).map((p) => ({ raw: p, view: productView(p) })),
    [related],
  );
  const complementaryViews = useMemo(
    () => list(complementary).map((p) => ({ raw: p, view: productView(p) })),
    [complementary],
  );
  const { inCart, saved, toggleCart, toggleSaved } = useCartState(product);
  const compareList = useSelector((state) => state.compare || []);
  const inCompare = compareList.some((item) => item?._id === product._id);
  const [photo, setPhoto] = useState(0);
  const [shared, setShared] = useState(false);
  const [enquiryOpen, setEnquiryOpen] = useState(false);

  // Home > category > subcategory > product, with the subcategory only when
  // it sits under the category shown (same trail as the JSON-LD).
  const trail = productTrail(product, collections);
  const category = trail.length >= 3 ? trail[1] : null;
  const subcategory = trail.length === 4 ? trail[2] : null;
  const allCollections = [
    ...list(collections?.categories).map((c) => ["category", c]),
    ...list(collections?.subCategories).map((c) => ["subcategory", c]),
  ].filter(([, c]) => c?.title);

  const intro = view.blocks.filter((b) => b.kind === "p").slice(0, 1);
  const lists = view.blocks.filter((b) => b.kind === "list");
  const care = [
    ...view.blocks.filter((b) => b.kind === "p").slice(1),
    ...view.blocks.filter((b) => b.kind === "note"),
  ];
  const specFacts = view.specs.facts.filter(
    (f) => !/generic name|product name/i.test(f.label),
  );
  const highlights = HIGHLIGHT_KEYS.filter(([key]) => view.specs[key]).slice(
    0,
    3,
  );
  const automatic = /automatic|auto\b/i.test(product.title || "");

  // The endpoint ranks related products (manual links, then shared
  // subcategory, then shared category). Same-subcategory ones go in the
  // comparison; the rest fill "More like this".
  const alternatives = alternativesOf(
    view,
    relatedViews.map((r) => r.view),
  );
  const compareViews = [view, ...alternatives.slice(0, 3)];
  const compareIds = new Set(compareViews.map((v) => v.id));
  // Same kind first (a misfiled pump never follows a softener); other kinds
  // only when there is nothing of this kind.
  const sameKind = relatedViews.filter((r) => r.view.kind === view.kind);
  const moreLikeThis = (sameKind.length ? sameKind : relatedViews)
    .filter((r) => !compareIds.has(r.view.id))
    .slice(0, 4);

  const sections = [
    intro.length || lists.length ? ["overview", "Overview"] : null,
    specFacts.length ? ["specifications", "Specifications"] : null,
    hasFlow(view.kind) ? ["how-it-works", "How it works"] : null,
    care.length ? ["installation", "Installation and care"] : null,
    compareViews.length > 1 ? ["compare", "Compare"] : null,
    complementaryViews.length ? ["goes-with", "Goes with"] : null,
    guides.length ? ["guides", "Guides"] : null,
    ["reviews", "Reviews"],
  ].filter(Boolean);
  const sectionKey = sections.map(([id]) => id).join(" ");
  const sectionIds = useMemo(() => sectionKey.split(" "), [sectionKey]);
  const active = useActiveSection(sectionIds);

  const crumbs = trail.map((t, i) => ({
    label: t.name,
    href: i === trail.length - 1 ? undefined : t.path,
  }));

  const ask = () => openAssistant(productAssistantPrompt(product));
  const buyNow = () => {
    if (!inCart) toggleCart();
    router.push("/checkout");
  };
  const toggleCompare = () =>
    dispatch(
      inCompare
        ? { type: "REMOVE_FROM_COMPARE", payload: product._id }
        : { type: "ADD_TO_COMPARE", payload: product },
    );
  const share = async () => {
    const url = window.location.href.split(/[?#]/)[0];
    try {
      if (navigator.share) await navigator.share({ title: view.name, url });
      else {
        await navigator.clipboard?.writeText(url);
        setShared(true);
      }
    } catch {
      // Share sheet dismissed.
    }
  };

  return (
    <AquaLayout allowPageSticky>
      <div className={s.page}>
        <div className={s.container}>
          <Crumbs items={crumbs} />

          <div className={s.hero}>
            <div className={s.gallery}>
              <div className={s.stage}>
                <ProductImage
                  src={view.photos[photo] || view.image}
                  alt={view.name}
                  sizes="(max-width: 1024px) 100vw, 700px"
                  priority
                  className={s.stageImage}
                />
              </div>
              {view.photos.length > 1 && (
                <ul className={s.thumbs} aria-label="Photos">
                  {view.photos.map((src, i) => (
                    <li key={src}>
                      <button
                        type="button"
                        className={s.thumb}
                        aria-pressed={i === photo}
                        aria-label={`Photo ${i + 1} of ${view.photos.length}`}
                        onClick={() => setPhoto(i)}
                      >
                        <ProductImage src={src} alt="" sizes="80px" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <aside className={s.buyPanel} aria-label="Purchase">
              <div>
                <p className={s.eyebrow}>
                  {view.brand}
                  {view.brand && subcategory ? " · " : ""}
                  {subcategory && (
                    <Link href={subcategory.path}>{subcategory.name}</Link>
                  )}
                </p>
                <h1 className={s.productTitle}>{view.name}</h1>
              </div>
              {view.reading && (
                <p className={cx(s.reading)} style={{ margin: 0 }}>
                  {view.reading}
                </p>
              )}
              {view.rating && (
                <a href="#reviews" className={s.ratingLine}>
                  <span className={s.mono}>{view.rating.toFixed(1)}</span>
                  <span>
                    out of 5 · {view.reviewCount}{" "}
                    {view.reviewCount === 1 ? "review" : "reviews"}
                  </span>
                </a>
              )}

              <div className={s.priceBlock}>
                <div className={s.priceRow}>
                  <Price view={view} />
                  {view.mrp && <s className={s.mrp}>{formatInr(view.mrp)}</s>}
                  {view.offPercent > 0 && (
                    <span className={s.off}>{view.offPercent}% off</span>
                  )}
                </div>
                <span className={s.muted} style={{ fontSize: 13 }}>
                  Inclusive of all taxes
                </span>
              </div>

              <div>
                <p className={s.stockLine} style={{ margin: 0 }}>
                  <span
                    className={cx(s.dot, !view.inStock && s.dotOut)}
                    aria-hidden
                  />
                  {view.inStock ? "In stock" : "Out of stock"}
                </p>
                <DemandNote product={product} />
              </div>

              {highlights.length > 0 && (
                <dl className={s.highlights}>
                  {highlights.map(([key, label]) => (
                    <div key={key} className={s.highlight}>
                      <dt>{label}</dt>
                      <dd>{view.specs[key]}</dd>
                    </div>
                  ))}
                </dl>
              )}

              <div className={s.actions}>
                <button
                  type="button"
                  className={s.button}
                  onClick={toggleCart}
                  disabled={!view.inStock && !inCart}
                >
                  <ShoppingBagIcon className={s.icon} aria-hidden />
                  {inCart ? "In cart" : "Add to cart"}
                </button>
                <button
                  type="button"
                  className={s.buttonSecondary}
                  onClick={buyNow}
                  disabled={!view.inStock}
                >
                  Buy now
                </button>
              </div>

              <div className={s.tools}>
                <button
                  type="button"
                  className={s.buttonQuiet}
                  onClick={toggleSaved}
                  aria-pressed={saved}
                >
                  <HeartIcon className={s.icon} aria-hidden />
                  {saved ? "Saved" : "Save"}
                </button>
                <button
                  type="button"
                  className={s.buttonQuiet}
                  onClick={toggleCompare}
                  aria-pressed={inCompare}
                >
                  <ArrowsRightLeftIcon className={s.icon} aria-hidden />
                  {inCompare ? "In compare" : "Compare"}
                </button>
                <button type="button" className={s.buttonQuiet} onClick={share}>
                  <ShareIcon className={s.icon} aria-hidden />
                  {shared ? "Link copied" : "Share"}
                </button>
              </div>

              <div className={s.helpRow}>
                <p>Not sure it suits your water?</p>
                <div>
                  {assistantAvailable && (
                    <button
                      type="button"
                      className={s.buttonQuiet}
                      onClick={ask}
                    >
                      <ChatBubbleLeftEllipsisIcon
                        className={s.icon}
                        aria-hidden
                      />
                      Ask Aqua
                    </button>
                  )}
                  <button
                    type="button"
                    className={s.buttonQuiet}
                    onClick={() => setEnquiryOpen(true)}
                  >
                    <PhoneIcon className={s.icon} aria-hidden />
                    Check suitability
                  </button>
                </div>
              </div>
            </aside>
          </div>
        </div>

        <nav className={s.sectionNav} aria-label="On this page">
          <div className={s.container}>
            <ol>
              {sections.map(([id, label]) => (
                <li key={id}>
                  <a
                    href={`#${id}`}
                    aria-current={active === id ? "true" : undefined}
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ol>
          </div>
        </nav>

        <div className={s.container}>
          {(intro.length > 0 || lists.length > 0) && (
            <section
              className={s.section}
              id="overview"
              aria-labelledby="pp-overview"
            >
              <div className={s.sectionHead}>
                <h2 className={s.sectionTitle} id="pp-overview">
                  Overview
                </h2>
              </div>
              <div className={s.prose}>
                {intro.map((b) => (
                  <p key={b.text}>{b.text}</p>
                ))}
                {lists.map((b) => (
                  <ul key={b.items[0]}>
                    {b.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                ))}
              </div>
              {allCollections.length > 0 && (
                <ul
                  className={s.chips}
                  style={{ marginTop: 24 }}
                  aria-label="Collections"
                >
                  {allCollections.map(([type, c]) => (
                    <li key={`${type}-${c._id}`}>
                      <Link
                        className={s.chip}
                        href={collectionHref(type, c.title)}
                      >
                        {collectionName(c.title)}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {specFacts.length > 0 && (
            <section
              className={s.section}
              id="specifications"
              aria-labelledby="pp-specs"
            >
              <div className={s.sectionHead}>
                <h2 className={s.sectionTitle} id="pp-specs">
                  Specifications
                </h2>
              </div>
              <div className={s.panel}>
                <table className={s.specTable}>
                  <tbody>
                    {specFacts.map((f) => (
                      <tr key={f.label}>
                        <th scope="row">{f.label}</th>
                        <td>{f.value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {hasFlow(view.kind) && (
            <section
              className={s.section}
              id="how-it-works"
              aria-labelledby="pp-how"
            >
              <div className={s.sectionHead}>
                <div>
                  <h2 className={s.sectionTitle} id="pp-how">
                    How it works
                  </h2>
                  <p className={s.sectionLead}>
                    {view.kind === "softener"
                      ? "Every softener works the same way. The figures above say how much this one holds and how fast it flows."
                      : "The stages every RO purifier shares. The specifications list this model's own."}
                  </p>
                </div>
              </div>
              <div className={s.flow}>
                <div className={s.flowDrawing}>
                  <FlowDrawing kind={view.kind} automatic={automatic} />
                </div>
                <ol className={s.steps}>
                  {FLOW_STEPS[view.kind](automatic).map((step) => (
                    <li key={step.title}>
                      <strong>{step.title}</strong>
                      <span>{step.text}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </section>
          )}

          {care.length > 0 && (
            <section
              className={s.section}
              id="installation"
              aria-labelledby="pp-install"
            >
              <div className={s.sectionHead}>
                <h2 className={s.sectionTitle} id="pp-install">
                  Installation and care
                </h2>
              </div>
              <div className={cx(s.panel, s.prose)}>
                {care.map((b) => (
                  <p key={b.text}>{b.text}</p>
                ))}
              </div>
            </section>
          )}

          {compareViews.length > 1 && (
            <section
              className={s.section}
              id="compare"
              aria-labelledby="pp-compare"
            >
              <div className={s.sectionHead}>
                <div>
                  <h2 className={s.sectionTitle} id="pp-compare">
                    Compare with similar products
                  </h2>
                  <p className={s.sectionLead}>
                    Figures from each product&apos;s own specification.
                  </p>
                </div>
              </div>
              <CompareTable
                views={compareViews}
                currentId={view.id}
                caption={`${view.name} compared with similar products`}
              />
            </section>
          )}

          {complementaryViews.length > 0 && (
            <section
              className={s.section}
              id="goes-with"
              aria-labelledby="pp-goes-with"
            >
              <div className={s.sectionHead}>
                <div>
                  <h2 className={s.sectionTitle} id="pp-goes-with">
                    Goes with this product
                  </h2>
                  <p className={s.sectionLead}>Chosen by the Aquakart team.</p>
                </div>
              </div>
              <div className={s.grid}>
                {complementaryViews.map(({ raw, view: v }) => (
                  <ProductCard key={v.id} view={v} product={raw} />
                ))}
              </div>
            </section>
          )}

          <Guides cards={guides.slice(0, 4)} title="Guides for this product" />

          <Reviews
            productId={product._id}
            view={view}
            initialReviews={reviews}
          />

          {moreLikeThis.length > 0 && (
            <section className={s.section} aria-labelledby="pp-more">
              <div className={s.sectionHead}>
                <h2 className={s.sectionTitle} id="pp-more">
                  More like this
                </h2>
                {category && (
                  <Link href={category.path} className={s.buttonQuiet}>
                    All {category.name.toLowerCase()}
                  </Link>
                )}
              </div>
              <div className={s.grid}>
                {moreLikeThis.map(({ raw, view: v }) => (
                  <ProductCard key={v.id} view={v} product={raw} />
                ))}
              </div>
            </section>
          )}
        </div>

        <div className={s.purchaseBar}>
          <Price view={view} />
          {assistantAvailable && (
            <button
              type="button"
              className={s.iconButton}
              aria-label="Ask Aqua about this product"
              onClick={ask}
            >
              <ChatBubbleLeftEllipsisIcon className={s.icon} />
            </button>
          )}
          <button
            type="button"
            className={s.button}
            onClick={toggleCart}
            disabled={!view.inStock && !inCart}
          >
            {inCart ? "In cart" : "Add to cart"}
          </button>
        </div>
      </div>

      <AquaEnquireForm
        open={enquiryOpen}
        close={() => setEnquiryOpen(false)}
        mode="product"
        product={product}
        source="product_page"
        title="Check product suitability"
        defaultMessage={`I want to confirm whether ${view.name} is right for my water and installation.`}
      />
    </AquaLayout>
  );
}
