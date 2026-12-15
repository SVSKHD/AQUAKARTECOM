// A list the sitemap cannot do without. A failed request, a response that is
// not a list, or an empty product or category list means the API is down or
// broken, not that the catalogue is empty.
export const sitemapSource = (result, { required = false } = {}) => {
  if (result?.status !== "fulfilled") return null;
  const list = result.value?.data?.data;
  if (!Array.isArray(list)) return null;
  if (required && list.length === 0) return null;
  return list;
};
