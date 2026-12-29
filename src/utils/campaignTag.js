// Remembers, for this browser tab only, the campaign a visit came from, so an
// enquiry sent from a later page still says which reel brought the visitor.
const KEY = "aquakart_campaign";
const FIELDS = ["utm_source", "utm_medium", "utm_campaign", "utm_content"];

const read = (search) => {
  const params = new URLSearchParams(search);
  const tag = new URLSearchParams();
  for (const field of FIELDS)
    if (params.get(field)) tag.set(field, params.get(field).slice(0, 80));
  return tag.has("utm_source") ? tag.toString() : "";
};

export const rememberCampaign = () => {
  try {
    const tag = read(window.location.search);
    if (tag) window.sessionStorage.setItem(KEY, tag);
  } catch {
    // Storage can be blocked; the visit goes on without the tag.
  }
};

// The page address with the remembered campaign added when it has none.
export const withCampaign = (href) => {
  try {
    const url = new URL(href);
    const tag = window.sessionStorage.getItem(KEY);
    if (!tag || url.searchParams.has("utm_source")) return href;
    for (const [field, value] of new URLSearchParams(tag))
      url.searchParams.set(field, value);
    return url.toString();
  } catch {
    return href;
  }
};
