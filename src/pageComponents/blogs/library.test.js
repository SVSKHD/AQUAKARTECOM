import { describe, expect, it } from "vitest";
import {
  blogHref,
  buildTopics,
  filterCards,
  formatBlogDate,
  sortCards,
  toBlogCard,
} from "./library";

const words = (n) => Array.from({ length: n }, (_, i) => `w${i}`).join(" ");

const post = (over = {}) => ({
  _id: "id1",
  slug: "s1",
  title: "Water Softener Price in Hyderabad",
  description: `<p>${words(1000)}</p>`,
  shortDescription: "What changes the cost",
  category: { _id: "c1", title: "Softeners" },
  titleImages: [{ secure_url: "https://img/1.webp", id: "x" }],
  tags: ["Hyderabad", { name: "Buying Guide" }],
  keywords: ["softener price"],
  createdAt: "2026-12-06T20:00:00.000Z",
  ...over,
});

describe("toBlogCard", () => {
  it("keeps card fields only, never the article body", () => {
    const card = toBlogCard(post());
    expect(card).toMatchObject({
      _id: "id1",
      slug: "s1",
      image: "https://img/1.webp",
      titleImages: [{ secure_url: "https://img/1.webp" }],
      topic: "softeners",
      topicLabel: "Water Softeners",
      readingMinutes: 5,
      tags: ["Hyderabad", "Buying Guide"],
    });
    expect(card).not.toHaveProperty("description");
    expect(JSON.stringify(card)).not.toContain("w999");
  });

  it("carries a summary and at most 4 key points for the preview", () => {
    const card = toBlogCard(
      post({
        summary: "<p>Short <b>summary</b></p>",
        keyHighlights: ["One", "", "Two", "Three", "Four", "Five"],
      }),
    );
    expect(card.summary).toBe("Short summary");
    expect(card.highlights).toEqual(["One", "Two", "Three", "Four"]);
    expect(toBlogCard(post()).summary).toBe("What changes the cost");
  });

  it("labels CRM category titles for readers", () => {
    const label = (title) =>
      toBlogCard(post({ category: { title } })).topicLabel;
    expect(label("Ro-Purifiers")).toBe("RO Purifiers");
    expect(label("Softener-&-Sand-Filter-Combos")).toBe("Softener Combos");
    expect(label("Borewell-Care")).toBe("Borewell Care");
  });

  it("places posts without a category by their title", () => {
    const topic = (title) => toBlogCard(post({ category: null, title })).topic;
    expect(topic("What Size Water Softener Do You Need?")).toBe("softeners");
    expect(topic("Under-Sink RO Purifier Installation Checklist")).toBe(
      "ro-purifiers",
    );
    expect(topic("Monsoon tips")).toBe("general");
    // A bare ObjectId is not a name.
    expect(
      toBlogCard(post({ category: "66b388e5aaee5040f671f5fe", title: "x" }))
        .topic,
    ).toBe("general");
  });
});

describe("library filters", () => {
  const cards = [
    toBlogCard(post()),
    toBlogCard(
      post({
        _id: "id2",
        slug: "s2",
        title: "RO not dispensing water",
        category: { title: "Ro-Purifiers" },
        description: words(300),
        tags: [],
        keywords: [],
        createdAt: "2025-01-01T00:00:00.000Z",
      }),
    ),
    toBlogCard(
      post({
        _id: "id3",
        slug: "",
        title: "Softener regeneration explained",
        tags: ["Maintenance"],
        keywords: [],
        createdAt: "2026-03-01T00:00:00.000Z",
      }),
    ),
  ];

  it("counts topics, biggest first", () => {
    expect(buildTopics(cards)).toEqual([
      { key: "softeners", label: "Water Softeners", count: 2 },
      { key: "ro-purifiers", label: "RO Purifiers", count: 1 },
    ]);
  });

  it("filters by topic and by every search word, tags included", () => {
    const ids = (list) => list.map((c) => c._id);
    expect(ids(filterCards(cards, { topic: "ro-purifiers" }))).toEqual(["id2"]);
    expect(ids(filterCards(cards, { query: "softener maintenance" }))).toEqual([
      "id3",
    ]);
    expect(ids(filterCards(cards, { query: "  hyderabad " }))).toEqual(["id1"]);
    expect(filterCards(cards, { topic: "softeners", query: "ro" })).toEqual([]);
  });

  it("sorts newest, oldest and quickest", () => {
    const ids = (sort) => sortCards(cards, sort).map((c) => c._id);
    expect(ids("newest")).toEqual(["id1", "id3", "id2"]);
    expect(ids("oldest")).toEqual(["id2", "id3", "id1"]);
    expect(ids("quick")[0]).toBe("id2");
  });

  it("links by slug, then id", () => {
    expect(blogHref(cards[0])).toBe("/blog/s1");
    expect(blogHref(cards[2])).toBe("/blog/id3");
  });
});

describe("formatBlogDate", () => {
  it("uses India time regardless of the machine's zone", () => {
    expect(formatBlogDate("2026-12-06T20:00:00.000Z")).toBe("7 Dec 2026");
    expect(formatBlogDate("")).toBe("");
    expect(formatBlogDate("nope")).toBe("");
  });
});
