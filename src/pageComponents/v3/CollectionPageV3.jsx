import Link from "next/link";
import { useMemo, useState } from "react";
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline";

import AquaLayout from "@/components/Layout/Layout";
import useAssistant from "@/utils/assistant";

import CapacityLadder from "./CapacityLadder";
import {
  SORTS,
  collectionHref,
  collectionName,
  filterProducts,
  firstSentences,
  formatInr,
  ladderOf,
  productView,
  sameId,
} from "./catalog";
import {
  AskAqua,
  CompareTable,
  Crumbs,
  Guides,
  ProductCard,
  ProductImage,
  PrototypeNote,
} from "./ui";
import s from "./v3.module.css";

const firstPhoto = (record) =>
  (Array.isArray(record?.photos) ? record.photos : []).find(
    (p) => p?.secure_url,
  )?.secure_url || "";

export default function CollectionPageV3({
  type,
  collection,
  parent,
  products,
  subcategories,
  posts,
}) {
  const { openAssistant } = useAssistant();
  const name = collectionName(collection.title);
  const entries = useMemo(
    () => products.map((raw) => ({ raw, view: productView(raw) })),
    [products],
  );
  const views = entries.map((e) => e.view);
  const rawById = new Map(entries.map((e) => [e.view.id, e.raw]));
  const ladder = ladderOf(views);
  const { lead, rest } = firstSentences(collection.description, 2);
  const prices = views.map((v) => v.price).filter(Boolean);
  const from = prices.length ? Math.min(...prices) : null;

  // Category: its subcategories with the products this page actually lists.
  // Subcategory: its siblings under the same parent.
  const categoryId = type === "category" ? collection._id : parent?._id;
  const family = subcategories.filter((sub) =>
    sameId(sub.category, categoryId),
  );
  const counted = family
    .map((sub) => ({
      sub,
      count: views.filter((v) => v.subCategoryId === sub._id).length,
    }))
    .filter((entry) => type === "subcategory" || entry.count > 0);

  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("featured");
  const [subFilter, setSubFilter] = useState("");
  const [brand, setBrand] = useState("");
  const brands = [...new Set(views.map((v) => v.brand).filter(Boolean))];
  const shown = filterProducts(views, {
    query,
    sort,
    brand,
    subCategoryId: subFilter,
  });

  const crumbs = [
    { label: "Home", href: "/" },
    parent && {
      label: collectionName(parent.title),
      href: collectionHref("category", parent.title),
    },
    { label: name },
  ].filter(Boolean);

  const prompts = [
    `Which ${name.toLowerCase()} suits my home?`,
    ladder.length > 1 ? "What size do I need for my family?" : null,
    "What does installation involve?",
  ].filter(Boolean);

  const image =
    firstPhoto(collection) || views.find((v) => v.image)?.image || "";
  const liveHref = `/${type}/${encodeURIComponent(collection.title)}`;

  return (
    <AquaLayout>
      <div className={s.page}>
        <PrototypeNote liveHref={liveHref} />
        <div className={s.container}>
          <Crumbs items={crumbs} />

          <header className={s.collectionHero}>
            <div>
              <h1 className={s.collectionTitle}>{name}</h1>
              {lead && <p className={s.collectionLead}>{lead}</p>}
              <p className={s.collectionMeta}>
                <span>
                  {views.length} {views.length === 1 ? "product" : "products"}
                </span>
                {from && <span>from {formatInr(from)}</span>}
              </p>
              <div className={s.heroActions}>
                <a
                  className={s.button}
                  href={ladder.length > 1 ? "#sizes" : "#products"}
                >
                  {ladder.length > 1 ? "Compare sizes" : "See products"}
                </a>
                <button
                  type="button"
                  className={s.buttonSecondary}
                  onClick={() => openAssistant(prompts[0])}
                >
                  Ask Aqua
                </button>
              </div>
            </div>
            <div className={`${s.stage} ${s.collectionStage}`}>
              <ProductImage
                src={image}
                alt=""
                sizes="(max-width: 1024px) 100vw, 600px"
                priority
                className={s.stageImage}
              />
            </div>
          </header>

          {counted.length > 0 && (
            <section className={s.section} aria-labelledby="v3-subs">
              <div className={s.sectionHead}>
                <h2 className={s.sectionTitle} id="v3-subs">
                  {type === "category"
                    ? `Types of ${name.toLowerCase()}`
                    : `More in ${collectionName(parent?.title)}`}
                </h2>
              </div>
              <ul className={s.subGrid}>
                {counted
                  .filter((entry) => entry.sub._id !== collection._id)
                  .map(({ sub, count }) => (
                    <li key={sub._id}>
                      <Link
                        className={s.subCard}
                        href={collectionHref("subcategory", sub.title)}
                      >
                        <span className={s.subThumb}>
                          <ProductImage
                            src={firstPhoto(sub)}
                            alt=""
                            sizes="72px"
                          />
                        </span>
                        <span>
                          <strong>{collectionName(sub.title)}</strong>
                          {type === "category" && (
                            <span className={s.subCount}>
                              {count} {count === 1 ? "product" : "products"}
                            </span>
                          )}
                        </span>
                      </Link>
                    </li>
                  ))}
              </ul>
            </section>
          )}

          {ladder.length > 1 && (
            <section
              className={s.section}
              id="sizes"
              aria-labelledby="v3-sizes"
            >
              <div className={s.sectionHead}>
                <div>
                  <h2 className={s.sectionTitle} id="v3-sizes">
                    Sizes in this range
                  </h2>
                  <p className={s.sectionLead}>
                    More resin softens more water between regenerations. Flow
                    rate is how much the softener can deliver at once.
                  </p>
                </div>
              </div>
              <CapacityLadder views={ladder} />
            </section>
          )}

          {type === "subcategory" && views.length > 1 && (
            <section className={s.section} aria-labelledby="v3-select">
              <div className={s.sectionHead}>
                <h2 className={s.sectionTitle} id="v3-select">
                  Choose by specification
                </h2>
              </div>
              <CompareTable
                views={(ladder.length ? ladder : views).slice(0, 6)}
                caption={`${name} compared`}
              />
            </section>
          )}

          <section
            className={s.section}
            id="products"
            aria-labelledby="v3-products"
          >
            <div className={s.sectionHead}>
              <h2 className={s.sectionTitle} id="v3-products">
                All {name.toLowerCase()}
              </h2>
            </div>
            <div className={s.toolbar}>
              <label className={s.search}>
                <MagnifyingGlassIcon className={s.icon} aria-hidden />
                <span className="sr-only">Search {name}</span>
                <input
                  type="search"
                  placeholder="Search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              {brands.length > 1 && (
                <label>
                  <span className="sr-only">Brand</span>
                  <select
                    className={s.select}
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                  >
                    <option value="">All brands</option>
                    {brands.map((b) => (
                      <option key={b}>{b}</option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                <span className="sr-only">Sort</span>
                <select
                  className={s.select}
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                >
                  {SORTS.map((o) => (
                    <option key={o.key} value={o.key}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {type === "category" && counted.length > 1 && (
              <div
                className={s.filterChips}
                role="group"
                aria-label="Filter by type"
              >
                <button
                  type="button"
                  className={s.filterChip}
                  aria-pressed={!subFilter}
                  onClick={() => setSubFilter("")}
                >
                  All<span>{views.length}</span>
                </button>
                {counted.map(({ sub, count }) => (
                  <button
                    key={sub._id}
                    type="button"
                    className={s.filterChip}
                    aria-pressed={subFilter === sub._id}
                    onClick={() =>
                      setSubFilter(subFilter === sub._id ? "" : sub._id)
                    }
                  >
                    {collectionName(sub.title)}
                    <span>{count}</span>
                  </button>
                ))}
              </div>
            )}
            {shown.length ? (
              <div className={s.grid}>
                {shown.map((v, i) => (
                  <ProductCard
                    key={v.id}
                    view={v}
                    product={rawById.get(v.id)}
                    priority={i < 4}
                  />
                ))}
              </div>
            ) : (
              <div className={s.empty}>
                {views.length
                  ? "No products match. Clear the search or filters."
                  : "No products listed here yet."}
              </div>
            )}
          </section>

          <Guides cards={posts} title={`Guides on ${name.toLowerCase()}`} />

          {rest && (
            <section className={s.section} aria-labelledby="v3-guidance">
              <div className={s.sectionHead}>
                <h2 className={s.sectionTitle} id="v3-guidance">
                  Choosing {name.toLowerCase()}
                </h2>
              </div>
              <div className={`${s.panel} ${s.prose}`}>
                <p>{rest}</p>
              </div>
            </section>
          )}

          <section className={s.section} aria-labelledby="v3-ask">
            <div className={s.sectionHead}>
              <div>
                <h2 className={s.sectionTitle} id="v3-ask">
                  Ask Aqua
                </h2>
                <p className={s.sectionLead}>
                  Questions go to Aquakart&apos;s assistant, Aqua.
                </p>
              </div>
            </div>
            <AskAqua prompts={prompts} />
          </section>
        </div>
      </div>
    </AquaLayout>
  );
}
