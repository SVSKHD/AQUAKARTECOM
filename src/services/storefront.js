import axios from "axios";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "https://api.aquakart.co.in/v1";

export const getStorefrontStats = async (config = {}) => {
  const response = await axios.get(`${API_BASE}/storefront/stats`, config);
  return response?.data?.data || null;
};

export const getStorefrontStatsServerSide = async () => {
  try {
    return await getStorefrontStats({ timeout: 3000 });
  } catch {
    return null;
  }
};

// Public "recently bought" demand feed (product, coarse locality, hour-rounded
// time; no prices or customer details). The server caches it for 60s.
// The feed is optional: any failure resolves null instead of throwing.
export const getRecentPurchases = async (
  { area, limit, days } = {},
  config = {},
) => {
  const params = {};
  const where = String(area || "").trim();
  if (where) params.area = where.slice(0, 60);
  if (limit) params.limit = limit;
  if (days) params.days = days;
  try {
    const response = await axios.get(
      `${API_BASE}/storefront/recent-purchases`,
      { timeout: 5000, ...config, params },
    );
    return response?.data?.data || null;
  } catch {
    return null;
  }
};

// Public orders per locality with each one's most-bought products (the
// hot-picks map). Anonymous: area names and counts only. Optional like the
// feed: any failure resolves null.
export const getDemandAreas = async ({ days } = {}, config = {}) => {
  try {
    const response = await axios.get(`${API_BASE}/storefront/demand-areas`, {
      timeout: 5000,
      ...config,
      params: days ? { days } : {},
    });
    return response?.data?.data || null;
  } catch {
    return null;
  }
};

// Storefront V3 page data (backend src/controllers/storefrontCatalog.js).
// Product lookup accepts a slug, an SEO slug or an id. Errors are thrown so
// the page can tell a 404 from an outage.
export const getProductPage = async (slug, config = {}) => {
  const response = await axios.get(
    `${API_BASE}/storefront/product/${encodeURIComponent(slug)}`,
    config,
  );
  return response?.data?.data || null;
};

// type is "category" or "subcategory"; title is the collection title as it
// appears in the URL (also matched case-insensitively, then by slug or id).
export const getCollectionPage = async (type, title, config = {}) => {
  const response = await axios.get(
    `${API_BASE}/storefront/collection/${type}/${encodeURIComponent(title)}`,
    config,
  );
  return response?.data?.data || null;
};
