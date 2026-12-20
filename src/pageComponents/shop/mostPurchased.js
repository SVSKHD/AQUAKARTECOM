import dayjs from "dayjs";
import {
  cleanProductName,
  describeRawProduct,
  matchProduct,
} from "@/utils/demandFeed";

// "16 Dec 2026" for a feed timestamp (the feed rounds times, so no clock).
export const formatInvoiceDate = (iso) => {
  const date = iso ? dayjs(iso) : null;
  return date && date.isValid() ? date.format("D MMM YYYY") : "";
};

const time = (iso) => {
  const value = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(value) ? value : 0;
};

// Ranked "most purchased" rows from the public demand feed: most orders first,
// then most units, then the most recent invoice. Products in the catalogue get
// their photo, price and link from it (never from the feed); anything else the
// feed carries, such as a service, is ranked by name with no link or price.
// `share` is orders relative to #1.
export const mostPurchasedRows = (feed, products = [], limit = 6) => {
  const rows = (feed?.trending || [])
    .map((item) => {
      const product = matchProduct(item, products);
      const view = describeRawProduct(product);
      const title = view?.title || cleanProductName(item.productName);
      if (!title) return null;
      return {
        key: product
          ? String(product._id || product.id)
          : `feed:${item.productId || item.productSlug || title}`,
        title,
        href: view?.href || null,
        photo: view?.photo || null,
        price: view?.price || null,
        orders: Number(item.orders) || 0,
        units: Number(item.units) || Number(item.orders) || 0,
        lastPurchasedAt: item.lastPurchasedAt || null,
      };
    })
    .filter(Boolean)
    .sort(
      (a, b) =>
        b.orders - a.orders ||
        b.units - a.units ||
        time(b.lastPurchasedAt) - time(a.lastPurchasedAt),
    )
    .slice(0, limit);

  const top = rows[0]?.orders || 0;
  return rows.map((row, index) => ({
    ...row,
    rank: index + 1,
    share: top ? row.orders / top : 0,
  }));
};

// The newest invoices in the feed, newest first, one row per product and day
// so a multi-line invoice doesn't fill the list with the same product.
export const latestInvoiceRows = (feed, products = [], limit = 4) => {
  const seen = new Set();
  return [...(feed?.recent || [])]
    .sort((a, b) => time(b.purchasedAt) - time(a.purchasedAt))
    .filter((item) => {
      const key = `${item.productId || item.productName}|${formatInvoiceDate(item.purchasedAt)}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, limit)
    .map((item) => {
      const view = describeRawProduct(matchProduct(item, products));
      return {
        key: `${item.productId || item.productName}-${item.purchasedAt}`,
        title: view?.title || cleanProductName(item.productName),
        href: view?.href || null,
        quantity: Number(item.quantity) || 1,
        area: item.area || null,
        date: formatInvoiceDate(item.purchasedAt),
        dateIso: item.purchasedAt || null,
      };
    });
};
