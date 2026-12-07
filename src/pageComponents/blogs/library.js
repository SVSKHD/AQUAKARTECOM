// Data and filtering for the /blogs library page.
//
// /all-blogs returns every post with its full HTML body (hundreds of KB for
// ~50 posts). The page only needs card fields, so getServerSideProps runs each
// post through toBlogCard() and the browser never downloads the article text.
import { getCategoryName } from "@/utils/blogCategory";

export const PAGE_SIZE = 12;

export const SORTS = [
  { key: "newest", label: "Newest first" },
  { key: "oldest", label: "Oldest first" },
  { key: "quick", label: "Quick reads" },
];

// Category titles from the CRM -> labels readers see. Unknown titles are
// cleaned up by labelFromTitle().
const TOPIC_LABELS = {
  softeners: "Water Softeners",
  "ro-purifiers": "RO Purifiers",
  filters: "Filters",
  "pressure-pumps": "Pressure Pumps",
  "softener-sand-filter-combos": "Softener Combos",
};

// Posts saved without a category are placed by their title.
const TITLE_TOPICS = [
  [/soften/i, "softeners"],
  [/\bro\b|purifier/i, "ro-purifiers"],
  [/pump/i, "pressure-pumps"],
  [/filter/i, "filters"],
];

const GENERAL = "general";

export const slugifyTopic = (value = "") =>
  String(value)
    .toLowerCase()
    .replace(/&/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const labelFromTitle = (title) =>
  title
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());

export const topicLabel = (key, fallbackTitle = "") =>
  TOPIC_LABELS[key] ||
  (key === GENERAL
    ? "General"
    : labelFromTitle(fallbackTitle || key.replace(/-/g, " ")));

export const stripHtml = (value = "") =>
  typeof value === "string"
    ? value
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;/g, " ")
        .replace(/\s+/g, " ")
        .trim()
    : "";

const firstImage = (post) =>
  post?.titleImages?.[0]?.secure_url ||
  post?.photos?.[0]?.secure_url ||
  post?.image?.secure_url ||
  "";

const topicOf = (post) => {
  const title = getCategoryName(post?.category);
  if (title) return { key: slugifyTopic(title), title };
  const match = TITLE_TOPICS.find(([pattern]) => pattern.test(post?.title));
  return { key: match ? match[1] : GENERAL, title: "" };
};

// Full API post -> the small object a card needs (plus what the page's SEO
// markup reads: slug, _id, titleImages, shortDescription, keywords, dates).
export const toBlogCard = (post = {}) => {
  const body = stripHtml(post.description || post.content);
  const words = body ? body.split(" ").length : 0;
  const topic = topicOf(post);
  const image = firstImage(post);
  const excerpt = (
    stripHtml(post.shortDescription) ||
    body ||
    "Practical guidance from Aquakart for making better water decisions."
  ).slice(0, 220);

  return {
    _id: String(post._id || post.id || ""),
    slug: post.slug || "",
    title: post.title || "Aquakart water guide",
    shortDescription: excerpt,
    image,
    imageAlt: post.titleImageAlt || post.title || "Aquakart water guide",
    titleImages: image ? [{ secure_url: image }] : [],
    topic: topic.key,
    topicLabel: topicLabel(topic.key, topic.title),
    readingMinutes: Math.max(2, Math.ceil(words / 200)),
    // For the quick preview: a short summary and up to 4 key points.
    summary: stripHtml(post.summary).slice(0, 400) || excerpt,
    highlights: (Array.isArray(post.keyHighlights) ? post.keyHighlights : [])
      .map((h) => stripHtml(typeof h === "string" ? h : h?.text || ""))
      .filter(Boolean)
      .slice(0, 4)
      .map((h) => h.slice(0, 180)),
    keywords: Array.isArray(post.keywords) ? post.keywords : [],
    tags: (Array.isArray(post.tags) ? post.tags : [])
      .map((t) => (typeof t === "object" ? t?.name || t?.title : t))
      .filter((t) => typeof t === "string" && t.trim())
      .map((t) => t.trim()),
    createdAt: post.createdAt || post.publishedAt || null,
    updatedAt: post.updatedAt || null,
  };
};

export const blogHref = (card) => {
  const ref = card.slug || card._id;
  return ref ? `/blog/${encodeURIComponent(ref)}` : "/blogs";
};

const time = (card) => {
  const t = new Date(card.createdAt || 0).getTime();
  return Number.isNaN(t) ? 0 : t;
};

export const sortCards = (cards, sort = "newest") => {
  const list = [...cards];
  if (sort === "oldest") return list.sort((a, b) => time(a) - time(b));
  if (sort === "quick")
    return list.sort(
      (a, b) => a.readingMinutes - b.readingMinutes || time(b) - time(a),
    );
  return list.sort((a, b) => time(b) - time(a));
};

// [{ key, label, count }], biggest topic first, "General" last.
export const buildTopics = (cards) => {
  const byKey = new Map();
  cards.forEach((card) => {
    const entry = byKey.get(card.topic) || {
      key: card.topic,
      label: card.topicLabel,
      count: 0,
    };
    entry.count += 1;
    byKey.set(card.topic, entry);
  });
  return [...byKey.values()].sort(
    (a, b) =>
      (a.key === GENERAL) - (b.key === GENERAL) ||
      b.count - a.count ||
      a.label.localeCompare(b.label),
  );
};

// Every word of the query must appear in the title, excerpt, topic or tags.
export const filterCards = (cards, { topic = "", query = "" } = {}) => {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return cards.filter((card) => {
    if (topic && card.topic !== topic) return false;
    if (!words.length) return true;
    const haystack = [
      card.title,
      card.shortDescription,
      card.topicLabel,
      ...card.tags,
      ...card.keywords,
    ]
      .join(" ")
      .toLowerCase();
    return words.every((word) => haystack.includes(word));
  });
};

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

// "7 Dec 2026" in India time; same text on server and browser.
export const formatBlogDate = (value) => {
  const t = new Date(value || "").getTime();
  if (!value || Number.isNaN(t)) return "";
  const ist = new Date(t + 330 * 60 * 1000);
  return `${ist.getUTCDate()} ${MONTHS[ist.getUTCMonth()]} ${ist.getUTCFullYear()}`;
};
