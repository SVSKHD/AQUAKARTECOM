// Catalog content layer: turns the real backend records (product description
// HTML, category copy, blog relations) into structured page content.
//
// Everything here is derived from data the backend already returns. Nothing
// is invented: when a product has no installation note, there is no
// installation note; when no blog is related, no blog is shown.

const ENTITIES = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  rsquo: "’",
  lsquo: "‘",
  rdquo: "”",
  ldquo: "“",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  deg: "°",
  sup2: "²",
  times: "×",
  rupee: "₹",
};

export function decodeEntities(value = "") {
  return String(value).replace(
    /&(#x?[0-9a-f]+|[a-z0-9]+);/gi,
    (match, code) => {
      if (code[0] === "#") {
        const n =
          code[1] === "x" || code[1] === "X"
            ? parseInt(code.slice(2), 16)
            : parseInt(code.slice(1), 10);
        return Number.isFinite(n) ? String.fromCodePoint(n) : match;
      }
      const named = ENTITIES[code.toLowerCase()];
      return named ?? match;
    },
  );
}

export function textOf(html = "") {
  return decodeEntities(
    String(html)
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/\s+/g, " ")
    .trim();
}

// Some descriptions were saved with their markup escaped (the editor wrapped
// "&lt;h2&gt;" in <div>s). Unwrap those so they parse like the others.
function normaliseMarkup(html = "") {
  const raw = String(html);
  const escaped = /&lt;(h[1-6]|p|ul|li)\b/i.test(raw);
  if (!escaped) return raw;
  const unwrapped = raw
    .replace(/<\/?div[^>]*>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n");
  return decodeEntities(unwrapped);
}

export function normaliseLabel(label = "") {
  return textOf(label)
    .replace(/\s*\(\s*/g, " (")
    .replace(/\s*\)\s*/g, ")")
    .replace(/\s+/g, " ")
    .trim();
}

const NOTE_RE =
  /<p[^>]*>\s*<strong[^>]*>([^<]{2,40}?):?\s*<\/strong>\s*:?\s*([\s\S]*?)<\/p>/gi;
const SPEC_RE =
  /<li[^>]*>\s*<h4[^>]*>([\s\S]*?)<\/h4>\s*<p[^>]*>([\s\S]*?)<\/p>\s*<\/li>/gi;

/**
 * Parse a product description into intro copy, specifications, notes and
 * headed sections. Specs come from the `<li><h4>Label</h4><p>Value</p></li>`
 * pattern the catalogue uses; notes from `<strong>Important:</strong> …`.
 */
export function parseDescription(html = "") {
  let markup = normaliseMarkup(html);
  const specs = [];
  const seen = new Set();
  markup = markup.replace(SPEC_RE, (_, label, value) => {
    const l = normaliseLabel(label);
    const v = textOf(value);
    if (l && v && !seen.has(l.toLowerCase())) {
      seen.add(l.toLowerCase());
      specs.push({ label: l, value: v });
    }
    return "\n";
  });

  const notes = [];
  markup = markup.replace(NOTE_RE, (_, label, body) => {
    const text = textOf(body);
    if (text) notes.push({ label: textOf(label).replace(/:$/, ""), text });
    return "\n";
  });

  const sections = [];
  let current = { heading: "", level: 0, paragraphs: [], bullets: [] };
  const BLOCK_RE = /<(h[1-6]|p|li)[^>]*>([\s\S]*?)<\/\1>/gi;
  let match;
  while ((match = BLOCK_RE.exec(markup))) {
    const tag = match[1].toLowerCase();
    const text = textOf(match[2]);
    if (!text) continue;
    if (tag[0] === "h") {
      if (
        current.heading ||
        current.paragraphs.length ||
        current.bullets.length
      )
        sections.push(current);
      current = {
        heading: text,
        level: Number(tag[1]),
        paragraphs: [],
        bullets: [],
      };
    } else if (tag === "li") {
      current.bullets.push(text);
    } else {
      current.paragraphs.push(text);
    }
  }
  if (current.heading || current.paragraphs.length || current.bullets.length)
    sections.push(current);

  // Escaped descriptions put prose between "<p>" lines rather than inside them.
  if (!sections.length) {
    const loose = textOf(markup);
    if (loose)
      sections.push({
        heading: "",
        level: 0,
        paragraphs: [loose],
        bullets: [],
      });
  }

  // The first block is the introduction when it has no heading or only a
  // title heading (escaped descriptions open with the product name as h2).
  let intro = [];
  let extra = [];
  const first = sections[0];
  if (first && (!first.heading || first.level <= 2)) {
    [intro, extra] = [first.paragraphs.slice(0, 1), first.paragraphs.slice(1)];
    if (first.bullets.length)
      sections[0] = {
        heading: "",
        level: 0,
        paragraphs: [],
        bullets: first.bullets,
      };
    else sections.shift();
  }
  return { intro, extra, specs, notes, sections };
}

const HIDDEN_SPECS =
  /^(product (name|code|generic name)|colou?r\/finish|features)$/i;

const HIGHLIGHT_ORDER = [
  /water softened before regeneration/i,
  /resin volume/i,
  /purification production rate/i,
  /storage capacity/i,
  /tank capacity/i,
  /^maximum flow rate/i,
  /^flow rate/i,
  /motor power/i,
  /operating pressure/i,
  /filtration type/i,
  /operation type/i,
  /mounting/i,
  /total power consumption/i,
  /input power supply/i,
  /dimensions/i,
  /net weight/i,
];

/** The 2–4 specs worth showing first, in a stable order of importance. */
export function specHighlights(specs = [], limit = 4) {
  const picked = [];
  for (const pattern of HIGHLIGHT_ORDER) {
    const spec = specs.find(
      (s) => pattern.test(s.label) && s.value.length <= 48,
    );
    if (spec && !picked.includes(spec)) picked.push(spec);
    if (picked.length >= limit) break;
  }
  return picked;
}

export function visibleSpecs(specs = []) {
  return specs.filter((s) => !HIDDEN_SPECS.test(s.label));
}

export function modelOf(specs = []) {
  return (
    specs.find((s) => /^product code$/i.test(s.label))?.value ||
    specs.find((s) => /^product generic name$/i.test(s.label))?.value ||
    ""
  );
}

const SUITABILITY =
  /^(ideal place for installation|applications?|suitable (for|water source)|recommended application|water softener compatibility|water supply)$/i;

export function suitabilityOf(specs = []) {
  return specs.filter((s) => SUITABILITY.test(s.label));
}

// --- Guidance copy sorted out of the product's own description ---------------

const GUIDANCE = {
  installation:
    /\binstall|plumb|mount(ed|ing)?\b|wall space|power connection|inlet|overhead tank|connect/i,
  maintenance:
    /\bmaint|regenerat|\bsalt\b|brine|backwash|clean|service|replace|cartridge|membrane/i,
  working:
    /\bresin|reverse osmosis|\bmembrane\b|\buv\b|\buf\b|filters?\b|remov|convert|softens?|traps?|pressure|automatic start/i,
};

function sentences(text) {
  return String(text)
    .split(/(?<=[.!?])\s+(?=[A-Z₹])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Sort the description's own sentences into "how it works", "installation"
 * and "maintenance". A sentence is used once, in the first group it fits.
 */
export function guidanceOf(parsed) {
  const out = { working: [], installation: [], maintenance: [] };
  const used = new Set();
  const pools = [
    ...parsed.extra,
    ...parsed.sections.flatMap((s) => [...s.paragraphs]),
  ];
  for (const para of pools) {
    for (const sentence of sentences(para)) {
      if (used.has(sentence)) continue;
      for (const key of ["maintenance", "installation", "working"]) {
        if (GUIDANCE[key].test(sentence)) {
          out[key].push(sentence);
          used.add(sentence);
          break;
        }
      }
    }
  }
  const installNotes = parsed.notes.filter((n) =>
    GUIDANCE.installation.test(n.text),
  );
  const otherNotes = parsed.notes.filter((n) => !installNotes.includes(n));
  return {
    working: out.working.slice(0, 4),
    installation: out.installation.slice(0, 4),
    maintenance: out.maintenance.slice(0, 4),
    installNotes,
    otherNotes,
  };
}

// --- Category kinds, topics and blog relevance ------------------------------

export function categoryKind(title = "") {
  const t = String(title).toLowerCase();
  if (/combo/.test(t)) return "combo";
  if (/soften/.test(t)) return "softener";
  if (/\bro\b|ro-|purifier/.test(t)) return "ro";
  if (/pump|booster/.test(t)) return "pump";
  if (/filter/.test(t)) return "filter";
  return "other";
}

// `broad` topics match many titles, so they only take what the specific ones leave.
const T = (key, label, pattern, broad = false) => ({
  key,
  label,
  pattern,
  broad,
});
const MAINTENANCE = T(
  "maintenance",
  "Maintenance",
  /maint|service|clean|troubleshoot|problem|not working|replace|lifespan|how often/i,
);

export const TOPICS = {
  softener: [
    T(
      "hard-water",
      "Hard water",
      /hard ?water|hardness|scale|scaling|limescale|tds/i,
      true,
    ),
    T("regeneration", "Regeneration", /regenerat|backwash|resin/i),
    T("salt", "Salt", /\bsalt|brine/i),
    MAINTENANCE,
    T(
      "capacity",
      "Sizing and capacity",
      /capacity|siz(e|ing)|family|how (big|much)|litre|\bflow\b|choose|buying guide|cost|price/i,
    ),
  ],
  ro: [
    T("tds", "TDS", /\btds\b|dissolved|total dissolved/i),
    T(
      "filtration",
      "Filtration",
      /filtrat|membrane|\buv\b|\buf\b|stage|reverse osmosis|\bro\b/i,
      true,
    ),
    MAINTENANCE,
    T(
      "drinking-water",
      "Drinking water",
      /drinking|taste|safe|health|mineral|borewell|municipal/i,
    ),
  ],
  filter: [
    T(
      "sediment",
      "Sediment and iron",
      /sand|sediment|iron|turbid|muddy|yellow|smell/i,
    ),
    T("borewell", "Borewell water", /borewell|tanker/i),
    MAINTENANCE,
  ],
  pump: [
    T("pressure", "Water pressure", /pressure|booster|flow/i, true),
    T("installation", "Installation", /install|plumb|overhead|tank/i),
    MAINTENANCE,
  ],
  combo: [
    T("hard-water", "Hard water", /hard ?water|hardness|scale|tds/i, true),
    T("sediment", "Sediment and iron", /sand|sediment|iron|borewell/i),
    MAINTENANCE,
  ],
  other: [MAINTENANCE],
};

// Kinds whose products are bought alongside one another.
export const COMPLEMENTS = {
  softener: ["filter", "combo", "pump"],
  combo: ["softener", "filter", "pump"],
  filter: ["softener", "combo", "pump"],
  ro: ["filter", "softener"],
  pump: ["softener", "filter"],
  other: [],
};

const idOf = (v) =>
  v && typeof v === "object" ? v._id || "" : v ? String(v) : "";
const idsOf = (list) =>
  Array.isArray(list) ? list.map(idOf).filter(Boolean) : [];

/** Trim a blog record to what pages need (the list endpoint carries full HTML). */
export function blogSummary(blog = {}) {
  return {
    _id: blog._id || "",
    title: blog.title || "",
    slug: blog.slug || "",
    shortDescription: textOf(blog.shortDescription || blog.summary || "").slice(
      0,
      260,
    ),
    image:
      blog.titleImages?.[0]?.secure_url || blog.photos?.[0]?.secure_url || "",
    imageAlt: blog.titleImageAlt || blog.title || "",
    category: idOf(blog.category),
    categories: idsOf(blog.categories),
    subCategory: idOf(blog.subCategory),
    subCategories: idsOf(blog.subCategories),
    product: idOf(blog.product),
    relatedProducts: idsOf(blog.relatedProducts),
    tags: Array.isArray(blog.tags) ? blog.tags.slice(0, 8) : [],
    createdAt: blog.createdAt || "",
    status: blog.status || "",
  };
}

/**
 * Score a blog against a page. Only explicit backend relations
 * (product, subcategory, category) qualify a blog; topic words then rank
 * the qualified ones. Ties break on recency, so results are stable.
 */
export function blogScore(blog, ctx) {
  const {
    productIds = [],
    subCategoryIds = [],
    categoryIds = [],
    kind = "other",
  } = ctx;
  let relation = 0;
  if (blog.product && productIds.includes(blog.product))
    relation = Math.max(relation, 100);
  if (blog.relatedProducts.some((id) => productIds.includes(id)))
    relation = Math.max(relation, 80);
  if (blog.subCategory && subCategoryIds.includes(blog.subCategory))
    relation = Math.max(relation, 45);
  if (blog.subCategories.some((id) => subCategoryIds.includes(id)))
    relation = Math.max(relation, 40);
  if (blog.category && categoryIds.includes(blog.category))
    relation = Math.max(relation, 25);
  if (blog.categories.some((id) => categoryIds.includes(id)))
    relation = Math.max(relation, 20);
  if (!relation) return 0;
  const haystack = `${blog.title} ${blog.tags.join(" ")}`;
  const topicHits = (TOPICS[kind] || []).filter((t) =>
    t.pattern.test(haystack),
  ).length;
  return relation + Math.min(topicHits, 3) * 4;
}

export function relatedBlogs(blogs = [], ctx, limit = 9) {
  return blogs
    .filter((b) => b.slug && (!b.status || b.status === "published"))
    .map((b) => ({ blog: b, score: blogScore(b, ctx) }))
    .filter((x) => x.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        String(b.blog.createdAt).localeCompare(String(a.blog.createdAt)),
    )
    .slice(0, limit)
    .map((x) => x.blog);
}

/** Group blogs under the kind's topics; a blog sits under its first match. */
export function blogsByTopic(blogs = [], kind = "other") {
  const topics = TOPICS[kind] || TOPICS.other;
  const groups = topics.map((t) => ({ key: t.key, label: t.label, blogs: [] }));
  for (const blog of blogs) {
    const haystack = `${blog.title} ${blog.tags.join(" ")}`;
    let index = topics.findIndex((t) => !t.broad && t.pattern.test(haystack));
    if (index < 0) index = topics.findIndex((t) => t.pattern.test(haystack));
    if (index >= 0) groups[index].blogs.push(blog);
  }
  return groups.filter((g) => g.blogs.length);
}

const QUESTION =
  /\?\s*$|^(how|what|why|which|when|where|can|do|does|is|are|should|will)\b/i;

/** FAQs drawn from real sources: question-titled guides and product notes. */
export function buildFaqs({
  blogs = [],
  notes = [],
  specs = [],
  name = "",
} = {}) {
  const faqs = [];
  const install = notes.find((n) => /install/i.test(n.text));
  if (install) {
    faqs.push({
      id: "installation",
      question: `Is installation included with ${name || "this product"}?`,
      answer: install.text,
    });
  }
  const place = specs.find((s) =>
    /^(ideal place for installation|mounting)$/i.test(s.label),
  );
  if (place) {
    faqs.push({
      id: "placement",
      question: `Where is ${name || "it"} installed?`,
      answer: `${place.label}: ${place.value}.`,
    });
  }
  const source = specs.find((s) =>
    /^(suitable water source|suitable for|applications?|recommended application)$/i.test(
      s.label,
    ),
  );
  if (source) {
    faqs.push({
      id: "suitability",
      question: `What is ${name || "it"} suitable for?`,
      answer: source.value,
    });
  }
  for (const blog of blogs) {
    if (!QUESTION.test(blog.title) || !blog.shortDescription) continue;
    faqs.push({
      id: `blog-${blog.slug}`,
      question: blog.title,
      answer: blog.shortDescription,
      href: `/blog/${blog.slug}`,
    });
    if (faqs.length >= 8) break;
  }
  return faqs;
}

// --- Listing helpers: picks, facets and comparison --------------------------

const priceOf = (p) => {
  const base = Number(p?.price) || 0;
  const offer = Number(p?.discountPrice) || 0;
  return offer > 0 && offer < base ? offer : base;
};
const savingOf = (p) => Math.max(0, (Number(p?.price) || 0) - priceOf(p));

/** Picks computed from real fields; a pick is omitted when the data can't support it. */
export function computePicks(products = []) {
  const picks = [];
  if (products.length < 3) return picks;
  const rated = products
    .filter((p) => Number(p.numberOfReviews) > 0 && Number(p.ratings) > 0)
    .sort(
      (a, b) =>
        Number(b.ratings) - Number(a.ratings) ||
        Number(b.numberOfReviews) - Number(a.numberOfReviews),
    );
  if (rated[0])
    picks.push({
      key: "rated",
      label: "Highest rated",
      reason: `${Number(rated[0].ratings).toFixed(1)} from ${rated[0].numberOfReviews} reviews`,
      product: rated[0],
    });

  const saving = [...products]
    .filter((p) => savingOf(p) > 0)
    .sort((a, b) => savingOf(b) - savingOf(a));
  if (saving[0] && saving[0] !== rated[0])
    picks.push({
      key: "saving",
      label: "Biggest saving",
      reason: `Save ₹${savingOf(saving[0]).toLocaleString("en-IN")}`,
      product: saving[0],
    });

  const priced = [...products]
    .filter((p) => priceOf(p) > 0)
    .sort((a, b) => priceOf(a) - priceOf(b));
  const entry = priced.find((p) => !picks.some((x) => x.product === p));
  if (entry)
    picks.push({
      key: "entry",
      label: "Lowest price",
      reason: `From ₹${priceOf(entry).toLocaleString("en-IN")}`,
      product: entry,
    });
  return picks;
}

const specMap = (p) => {
  const map = new Map();
  for (const s of parseDescription(p?.description || "").specs)
    map.set(s.label.toLowerCase(), s);
  return map;
};

const FACET_LABELS =
  /^(mounting|operation type|filtration type|system type|body material|suitable water source|input power supply)$/i;

/** Spec-based filters: labels present on 2+ products with 2–6 short values. */
export function specFacets(products = []) {
  const counts = new Map();
  for (const p of products) {
    for (const s of specMap(p).values()) {
      if (!FACET_LABELS.test(s.label) || s.value.length > 32) continue;
      const entry = counts.get(s.label) || new Map();
      entry.set(s.value, (entry.get(s.value) || 0) + 1);
      counts.set(s.label, entry);
    }
  }
  const facets = [];
  for (const [label, values] of counts) {
    const total = [...values.values()].reduce((a, b) => a + b, 0);
    if (total >= 2 && values.size >= 2 && values.size <= 6) {
      facets.push({ label, values: [...values.keys()].sort() });
    }
  }
  return facets;
}

export function specValue(product, label) {
  return specMap(product).get(String(label).toLowerCase())?.value || "";
}

/** Rows for a side-by-side table: labels present on at least two products. */
export function compareRows(products = []) {
  const maps = products.map(specMap);
  const freq = new Map();
  for (const m of maps)
    for (const s of m.values())
      if (!HIDDEN_SPECS.test(s.label))
        freq.set(s.label, (freq.get(s.label) || 0) + 1);
  const min = products.length > 1 ? 2 : 1;
  return [...freq.entries()]
    .filter(([, n]) => n >= min)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([label]) => ({
      label,
      values: maps.map((m) => m.get(label.toLowerCase())?.value || "—"),
    }));
}
