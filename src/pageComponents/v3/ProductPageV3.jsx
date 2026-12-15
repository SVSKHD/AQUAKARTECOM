import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  ArrowsRightLeftIcon,
  ChatBubbleLeftEllipsisIcon,
  HeartIcon,
  ShareIcon,
  ShoppingBagIcon,
} from "@heroicons/react/24/outline";

import AquaLayout from "@/components/Layout/Layout";
import useAssistant, { productAssistantPrompt } from "@/utils/assistant";

import FlowDrawing, { FLOW_STEPS, hasFlow } from "./FlowDrawing";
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
  PrototypeNote,
  Stars,
  cx,
  useCartState,
} from "./ui";
import s from "./v3.module.css";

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

const formatDate = (value) => {
  const d = new Date(value || "");
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
};

export default function ProductPageV3({
  product,
  related,
  subcategories,
  posts,
}) {
  const router = useRouter();
  const dispatch = useDispatch();
  const { openAssistant } = useAssistant();
  const view = useMemo(() => productView(product), [product]);
  const relatedViews = useMemo(
    () => related.map((p) => ({ raw: p, view: productView(p) })),
    [related],
  );
  const { inCart, saved, toggleCart, toggleSaved } = useCartState(product);
  const compareList = useSelector((state) => state.compare || []);
  const inCompare = compareList.some((item) => item?._id === product._id);
  const [photo, setPhoto] = useState(0);
  const [shared, setShared] = useState(false);

  const category =
    product.category && typeof product.category === "object"
      ? product.category
      : null;
  const subcategory =
    subcategories.find((sub) => sub._id === view.subCategoryId) || null;

  const intro = view.blocks.filter((b) => b.kind === "p").slice(0, 1);
  const lists = view.blocks.filter((b) => b.kind === "list");
  const care = [
    ...view.blocks.filter((b) => b.kind === "p").slice(1),
    ...view.blocks.filter((b) => b.kind === "note"),
  ];
  const specFacts = view.specs.facts.filter(
    (f) => !/generic name/i.test(f.label),
  );
  const highlights = HIGHLIGHT_KEYS.filter(([key]) => view.specs[key]).slice(
    0,
    3,
  );
  const automatic = /automatic|auto\b/i.test(product.title || "");

  const alternatives = alternativesOf(
    view,
    relatedViews.map((r) => r.view),
  );
  const compareViews = [view, ...alternatives.slice(0, 3)];
  const compareIds = new Set(compareViews.map((v) => v.id));
  const moreInCategory = relatedViews
    .filter((r) => !compareIds.has(r.view.id))
    .slice(0, 4);

  const sections = [
    intro.length || lists.length ? ["overview", "Overview"] : null,
    specFacts.length ? ["specifications", "Specifications"] : null,
    hasFlow(view.kind) ? ["how-it-works", "How it works"] : null,
    care.length ? ["installation", "Installation and care"] : null,
    compareViews.length > 1 ? ["compare", "Compare"] : null,
    posts.length ? ["guides", "Guides"] : null,
    ["reviews", "Reviews"],
  ].filter(Boolean);
  const sectionKey = sections.map(([id]) => id).join(" ");
  const sectionIds = useMemo(() => sectionKey.split(" "), [sectionKey]);
  const active = useActiveSection(sectionIds);

  const crumbs = [
    { label: "Home", href: "/" },
    category && {
      label: collectionName(category.title),
      href: collectionHref("category", category.title),
    },
    subcategory && {
      label: collectionName(subcategory.title),
      href: collectionHref("subcategory", subcategory.title),
    },
    { label: view.name },
  ].filter(Boolean);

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
    const url = window.location.href.replace("/v3/", "/");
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
        <PrototypeNote
          liveHref={`/product/${encodeURIComponent(product.slug || product._id)}`}
        />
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
                    <Link
                      href={collectionHref("subcategory", subcategory.title)}
                    >
                      {collectionName(subcategory.title)}
                    </Link>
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
                  <Stars value={view.rating} />
                  <span className={s.mono}>{view.rating.toFixed(1)}</span>
                  <span>
                    {view.reviewCount}{" "}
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

              <p className={s.stockLine} style={{ margin: 0 }}>
                <span
                  className={cx(s.dot, !view.inStock && s.dotOut)}
                  aria-hidden
                />
                {view.inStock ? "In stock" : "Out of stock"}
              </p>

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
                <button
                  type="button"
                  className={cx(s.buttonQuiet, s.askLink)}
                  onClick={ask}
                >
                  <ChatBubbleLeftEllipsisIcon className={s.icon} aria-hidden />
                  Ask Aqua
                </button>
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
              aria-labelledby="v3-overview"
            >
              <div className={s.sectionHead}>
                <h2 className={s.sectionTitle} id="v3-overview">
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
              {(category || subcategory) && (
                <ul
                  className={s.chips}
                  style={{ marginTop: 24 }}
                  aria-label="Collections"
                >
                  {[
                    category && ["category", category],
                    subcategory && ["subcategory", subcategory],
                  ]
                    .filter(Boolean)
                    .map(([type, c]) => (
                      <li key={c._id}>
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
              aria-labelledby="v3-specs"
            >
              <div className={s.sectionHead}>
                <h2 className={s.sectionTitle} id="v3-specs">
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
              aria-labelledby="v3-how"
            >
              <div className={s.sectionHead}>
                <div>
                  <h2 className={s.sectionTitle} id="v3-how">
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
              aria-labelledby="v3-install"
            >
              <div className={s.sectionHead}>
                <h2 className={s.sectionTitle} id="v3-install">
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
              aria-labelledby="v3-compare"
            >
              <div className={s.sectionHead}>
                <div>
                  <h2 className={s.sectionTitle} id="v3-compare">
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

          <Guides cards={posts} title="Guides for this product" />

          <section
            className={s.section}
            id="reviews"
            aria-labelledby="v3-reviews"
          >
            <div className={s.sectionHead}>
              <h2 className={s.sectionTitle} id="v3-reviews">
                Reviews
              </h2>
            </div>
            <div className={s.panel}>
              {view.rating ? (
                <div className={s.reviewSummary}>
                  <span className={s.reviewScore}>
                    {view.rating.toFixed(1)}
                  </span>
                  <div>
                    <Stars value={view.rating} />
                    <p
                      className={s.muted}
                      style={{ margin: "4px 0 0", fontSize: 14 }}
                    >
                      {view.reviewCount}{" "}
                      {view.reviewCount === 1 ? "review" : "reviews"}
                    </p>
                  </div>
                </div>
              ) : (
                <p className={s.muted} style={{ margin: 0 }}>
                  No reviews yet.
                </p>
              )}
              {view.reviews.length > 0 && (
                <ul className={s.reviewList}>
                  {view.reviews.slice(0, 6).map((r) => (
                    <li key={r.id}>
                      <div className={s.reviewMeta}>
                        <Stars value={r.rating} />
                        <span>{r.name}</span>
                        {r.createdAt && (
                          <time dateTime={r.createdAt}>
                            {formatDate(r.createdAt)}
                          </time>
                        )}
                      </div>
                      {r.comment && <p>{r.comment}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          {moreInCategory.length > 0 && category && (
            <section className={s.section} aria-labelledby="v3-more">
              <div className={s.sectionHead}>
                <h2 className={s.sectionTitle} id="v3-more">
                  More in {collectionName(category.title)}
                </h2>
                <Link
                  href={collectionHref("category", category.title)}
                  className={s.buttonQuiet}
                >
                  View all
                </Link>
              </div>
              <div className={s.grid}>
                {moreInCategory.map(({ raw, view: v }) => (
                  <ProductCard key={v.id} view={v} product={raw} />
                ))}
              </div>
            </section>
          )}
        </div>

        <div className={s.purchaseBar}>
          <Price view={view} />
          <button
            type="button"
            className={s.iconButton}
            aria-label="Ask Aqua about this product"
            onClick={ask}
          >
            <ChatBubbleLeftEllipsisIcon className={s.icon} />
          </button>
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
    </AquaLayout>
  );
}
