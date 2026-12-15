import Image from "next/image";
import Link from "next/link";
import { useSelector } from "react-redux";
import {
  ChatBubbleLeftEllipsisIcon,
  ChevronRightIcon,
  HeartIcon,
  ShoppingBagIcon,
} from "@heroicons/react/24/outline";
import { StarIcon } from "@heroicons/react/24/solid";

import BlogCard from "@/pageComponents/blogs/BlogCard";
import useProduct from "@/utils/product";
import useAssistant from "@/utils/assistant";
import { blogImageProps } from "@/utils/cloudinaryImage";

import { compareRowsFor, formatInr } from "./catalog";
import s from "./v3.module.css";

export const cx = (...names) => names.filter(Boolean).join(" ");

export function Crumbs({ items }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className={s.crumbs}>
        {items.map((item, i) => {
          const last = i === items.length - 1;
          return (
            <li key={`${item.label}-${i}`} style={{ display: "contents" }}>
              {i > 0 && <ChevronRightIcon className={s.crumbSep} aria-hidden />}
              {last || !item.href ? (
                <span aria-current={last ? "page" : undefined}>
                  {item.label}
                </span>
              ) : (
                <Link href={item.href}>{item.label}</Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function Stars({ value }) {
  const rounded = Math.round(value || 0);
  return (
    <span className={s.stars} aria-hidden>
      {[1, 2, 3, 4, 5].map((n) => (
        <StarIcon key={n} className={cx(s.star, n > rounded && s.starEmpty)} />
      ))}
    </span>
  );
}

// A product photo on the stone stage. Photos arrive with white or painted
// backgrounds; multiply blending lets the stage show through the white.
export function ProductImage({ src, alt, sizes, priority = false, className }) {
  if (!src) return <div className={s.stageEmpty}>No photo yet</div>;
  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      className={className}
      {...blogImageProps(src)}
    />
  );
}

export const Price = ({ view, className }) =>
  view.price ? (
    <span className={cx(s.price, className)}>{formatInr(view.price)}</span>
  ) : (
    <span className={cx(s.price, className)}>Price on request</span>
  );

const ignore = () => {};

// Cart and favourite state for one product, through the existing redux hook
// so the cart, checkout and favourites pages keep working unchanged.
export function useCartState(product) {
  const { AddAndRemoveCart, AddAndRemoveFav } = useProduct();
  const { cartData = [], favData = [] } = useSelector((state) => ({
    cartData: state.cartData || [],
    favData: state.favData || [],
  }));
  const id = product?._id;
  return {
    inCart: cartData.some((item) => item?._id === id),
    saved: favData.some((item) => item?._id === id),
    toggleCart: () => AddAndRemoveCart(product, ignore),
    toggleSaved: () => AddAndRemoveFav(product, ignore),
  };
}

export function ProductCard({ view, product, priority = false }) {
  const { inCart, saved, toggleCart, toggleSaved } = useCartState(product);
  return (
    <article className={s.card}>
      <div className={s.cardStage}>
        <ProductImage
          src={view.image}
          alt=""
          sizes="(max-width: 720px) 50vw, (max-width: 1280px) 33vw, 300px"
          priority={priority}
        />
      </div>
      <div className={s.cardBody}>
        {view.brand && <span className={s.cardBrand}>{view.brand}</span>}
        <h3 className={s.cardTitle}>
          <Link href={view.href}>{view.name}</Link>
        </h3>
        {view.reading && <span className={s.cardReading}>{view.reading}</span>}
        {!view.inStock && <span className={s.cardOut}>Out of stock</span>}
      </div>
      <div className={s.cardFoot}>
        <div className={s.cardPrice}>
          <strong>
            {view.price ? formatInr(view.price) : "Price on request"}
          </strong>
          {view.mrp && <s>{formatInr(view.mrp)}</s>}
        </div>
        <div className={s.cardActions}>
          <button
            type="button"
            className={s.iconButton}
            aria-pressed={saved}
            aria-label={
              saved ? `Remove ${view.name} from saved` : `Save ${view.name}`
            }
            onClick={toggleSaved}
          >
            <HeartIcon className={s.icon} />
          </button>
          <button
            type="button"
            className={s.iconButton}
            aria-pressed={inCart}
            aria-label={
              inCart
                ? `Remove ${view.name} from cart`
                : `Add ${view.name} to cart`
            }
            onClick={toggleCart}
            disabled={!view.inStock && !inCart}
          >
            <ShoppingBagIcon className={s.icon} />
          </button>
        </div>
      </div>
    </article>
  );
}

export function CompareTable({ views, currentId, caption }) {
  const rows = compareRowsFor(views);
  if (views.length < 2 || !rows.length) return null;
  return (
    <div className={s.compareWrap}>
      <table className={s.compare}>
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <td />
            {views.map((v) => (
              <th
                key={v.id}
                scope="col"
                className={v.id === currentId ? s.compareCurrent : undefined}
              >
                <Link href={v.href} className={s.compareHead}>
                  <span className={s.compareThumb}>
                    <ProductImage src={v.image} alt="" sizes="72px" />
                  </span>
                  <span>{v.name}</span>
                  {v.id === currentId && (
                    <span className={s.youAreHere}>This product</span>
                  )}
                </Link>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <th scope="row">{row.label}</th>
              {views.map((v) => (
                <td
                  key={v.id}
                  className={cx(
                    row.mono && s.mono,
                    v.id === currentId && s.compareCurrent,
                  )}
                >
                  {row.value(v) || "Not stated"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// cards: toBlogCard() results, built on the server so blog bodies never
// reach the page props.
export function Guides({ cards, title = "Guides" }) {
  if (!cards.length) return null;
  return (
    <section className={s.section} id="guides" aria-labelledby="v3-guides">
      <div className={s.sectionHead}>
        <h2 className={s.sectionTitle} id="v3-guides">
          {title}
        </h2>
        <Link href="/blogs" className={s.buttonQuiet}>
          All guides
        </Link>
      </div>
      <div className={s.guidesGrid}>
        {cards.map((card) => (
          <BlogCard
            key={card._id}
            card={card}
            sizes="(max-width: 720px) 100vw, 400px"
          />
        ))}
      </div>
    </section>
  );
}

export function AskAqua({ prompts }) {
  const { openAssistant } = useAssistant();
  if (!prompts.length) return null;
  return (
    <div className={s.askRow}>
      {prompts.map((prompt) => (
        <button
          key={prompt}
          type="button"
          className={s.askChip}
          onClick={() => openAssistant(prompt)}
        >
          <ChatBubbleLeftEllipsisIcon className={s.icon} aria-hidden />
          {prompt}
        </button>
      ))}
    </div>
  );
}

// Shown only on the prototype routes, so reviewers can open today's page.
export function PrototypeNote({ liveHref }) {
  return (
    <p className={s.prototypeNote}>
      Storefront V3 prototype, not indexed.{" "}
      <Link href={liveHref}>Open the live page</Link>
    </p>
  );
}
