import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const replace = vi.fn();
const router = { pathname: "/blogs", query: {}, isReady: true, replace };
const address = () => `${window.location.pathname}${window.location.search}`;
vi.mock("next/router", () => ({ useRouter: () => router }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/components/Layout/Layout", () => ({
  default: ({ children }) => <div>{children}</div>,
}));
vi.mock("@/components/image/LazyImage", () => ({
  default: ({ alt }) => <img alt={alt} />,
}));
vi.mock("@/components/images/KnowledgeFallback", () => ({
  default: () => <div />,
}));
vi.mock("@/components/loaders/AquaCardSkeleton", () => ({
  AquaSkeletonGrid: () => <div />,
}));
vi.mock("@/services/blog", () => ({ default: { AllBlogs: vi.fn() } }));

import AquaBlogComponent from "./index";
import { toBlogCard } from "./library";

const CATEGORIES = ["Softeners", "Softeners", "Ro-Purifiers", "Filters"];
// 30 posts, newest first: post 0 is 30 days newer than post 29.
const blogs = Array.from({ length: 30 }, (_, i) =>
  toBlogCard({
    _id: `id${i}`,
    slug: `post-${i}`,
    title: `Guide ${i} ${i === 7 ? "about TDS" : ""}`.trim(),
    description: "word ".repeat(300 + i * 50),
    category: { title: CATEGORIES[i % 4] },
    titleImages: [{ secure_url: `https://img/${i}.webp` }],
    createdAt: new Date(Date.UTC(2026, 10, 30 - i)).toISOString(),
  }),
);

const titles = (root = document) =>
  within(root)
    .getAllByRole("heading", { level: 3 })
    .map((h) => h.textContent);

const library = () =>
  screen
    .getByRole("heading", {
      level: 2,
      name: /All guides|Results|Water|RO|Filters/,
    })
    .closest("section");

describe("blogs library page", () => {
  beforeEach(() => {
    router.query = {};
    replace.mockClear();
    window.history.replaceState(
      { __N: true, as: "/blogs", url: "/blogs" },
      "",
      "/blogs",
    );
  });

  it("leads with the 4 newest, then 12 of the rest with Show more", async () => {
    render(<AquaBlogComponent initialBlogs={blogs} />);

    const latest = screen
      .getByRole("heading", { name: "Latest guides" })
      .closest("section");
    expect(titles(latest)).toEqual([
      "Guide 0",
      "Guide 1",
      "Guide 2",
      "Guide 3",
    ]);

    expect(titles(library())).toHaveLength(12);
    expect(titles(library())[0]).toBe("Guide 4");

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Show 12 more/ }));
    });
    expect(titles(library())).toHaveLength(24);
    expect(screen.getByRole("button", { name: /Show 2 more/ })).toBeTruthy();
  });

  it("shows topics with counts and filters by topic into the URL", async () => {
    render(<AquaBlogComponent initialBlogs={blogs} />);
    const softeners = screen.getByRole("button", {
      name: "Water Softeners 16",
    });
    expect(screen.getByRole("button", { name: "All 30" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await act(async () => {
      fireEvent.click(softeners);
    });

    expect(softeners).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("heading", { name: "Latest guides" })).toBeNull();
    expect(screen.getByText("16 guides in Water Softeners")).toBeTruthy();
    expect(address()).toBe("/blogs?topic=softeners");
    expect(window.history.state).toMatchObject({
      __N: true,
      as: "/blogs?topic=softeners",
      url: "/blogs?topic=softeners",
    });
    // No router navigation, so the app-wide route loader never shows.
    expect(replace).not.toHaveBeenCalled();
  });

  it("opens a shared link with its search, and can clear it", async () => {
    router.query = { q: "tds" };
    render(<AquaBlogComponent initialBlogs={blogs} />);
    expect(titles()).toEqual(["Guide 7 about TDS"]);
    expect(screen.getByText(/1 guide matching “tds”/)).toBeTruthy();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    });
    expect(screen.getByRole("heading", { name: "Latest guides" })).toBeTruthy();
    expect(address()).toBe("/blogs");
  });

  it("sorts quick reads first", async () => {
    render(<AquaBlogComponent initialBlogs={blogs} />);
    await act(async () => {
      fireEvent.change(screen.getByRole("combobox"), {
        target: { value: "quick" },
      });
    });
    expect(titles(library()).slice(0, 2)).toEqual(["Guide 0", "Guide 1"]);
    expect(address()).toBe("/blogs?sort=quick");
  });

  it("offers a way back when nothing matches", async () => {
    render(<AquaBlogComponent initialBlogs={blogs} />);
    await act(async () => {
      fireEvent.change(screen.getByRole("searchbox"), {
        target: { value: "zzzz" },
      });
    });
    expect(screen.getByText("No matching guides")).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Show all guides" }));
    });
    expect(titles()).toHaveLength(16);
  });
});
