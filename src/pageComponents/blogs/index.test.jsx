import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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
  default: ({ src, loader }) => (
    <img alt="" data-src={loader ? loader({ src, width: 640 }) : src} />
  ),
}));
vi.mock("@/components/images/KnowledgeFallback", () => ({
  default: () => <div />,
}));
vi.mock("@/components/loaders/AquaCardSkeleton", () => ({
  AquaSkeletonGrid: () => <div />,
}));
vi.mock("@/services/blog", () => ({ default: { AllBlogs: vi.fn() } }));

import AquaBlogComponent from "./index";
import { SPOTLIGHT_MS } from "./Spotlight";
import { toBlogCard } from "./library";

const CATEGORIES = ["Softeners", "Softeners", "Ro-Purifiers", "Filters"];
// 30 posts, newest first: post 0 is the newest. 16 softeners, 7 RO, 7 filters.
const blogs = Array.from({ length: 30 }, (_, i) =>
  toBlogCard({
    _id: `id${i}`,
    slug: `post-${i}`,
    title: `Guide ${i} ${i === 7 ? "about TDS" : ""}`.trim(),
    description: "word ".repeat(300 + i * 50),
    summary: `Summary of guide ${i}`,
    keyHighlights: [`Point A${i}`, `Point B${i}`],
    category: { title: CATEGORIES[i % 4] },
    titleImages: [
      {
        secure_url: `https://res.cloudinary.com/x/image/upload/v1/Blogs/${i}.webp`,
      },
    ],
    createdAt: new Date(Date.UTC(2026, 10, 30 - i)).toISOString(),
  }),
);

const shelf = (name) =>
  screen
    .getByRole("heading", { level: 2, name: new RegExp(`^${name}`) })
    .closest("section");
const cardTitles = (root = document) =>
  within(root)
    .getAllByRole("heading", { level: 3 })
    .map((h) => h.textContent);
const click = async (el) => {
  await act(async () => {
    fireEvent.click(el);
  });
};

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
  afterEach(() => vi.useRealTimers());

  it("opens on a spotlight of the 5 newest and a shelf per topic", () => {
    render(<AquaBlogComponent initialBlogs={blogs} />);

    const featured = screen.getByRole("list", { name: "Featured list" });
    expect(
      within(featured)
        .getAllByRole("link")
        .map((a) => a.getAttribute("href")),
    ).toEqual([
      "/blog/post-0",
      "/blog/post-1",
      "/blog/post-2",
      "/blog/post-3",
      "/blog/post-4",
    ]);

    // 16 softeners: the shelf shows 10 and offers the other 6.
    const softeners = shelf("Water Softeners");
    expect(cardTitles(softeners)).toHaveLength(10);
    expect(cardTitles(softeners)[0]).toBe("Guide 0");
    expect(
      within(softeners).getByRole("button", {
        name: "See 6 more in Water Softeners",
      }),
    ).toBeTruthy();
    expect(cardTitles(shelf("RO Purifiers"))).toHaveLength(7);
  });

  it("serves blog images through Cloudinary, not a second compression", () => {
    const { container } = render(<AquaBlogComponent initialBlogs={blogs} />);
    expect(container.querySelector("img").dataset.src).toBe(
      "https://res.cloudinary.com/x/image/upload/f_auto,q_auto:best,c_limit,w_640/v1/Blogs/0.webp",
    );
  });

  it("a topic chip opens that topic's grid and URL without router navigation", async () => {
    render(<AquaBlogComponent initialBlogs={blogs} />);
    const chip = screen.getByRole("button", { name: "Water Softeners 16" });
    expect(screen.getByRole("button", { name: "All 30" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await click(chip);

    expect(chip).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("list", { name: "Featured list" })).toBeNull();
    expect(screen.getByText("16 guides in Water Softeners")).toBeTruthy();
    expect(cardTitles()).toHaveLength(12);
    expect(address()).toBe("/blogs?topic=softeners");
    expect(window.history.state).toMatchObject({
      __N: true,
      as: "/blogs?topic=softeners",
    });
    expect(replace).not.toHaveBeenCalled();
  });

  it("See all on a shelf opens the topic", async () => {
    window.scrollTo = vi.fn();
    render(<AquaBlogComponent initialBlogs={blogs} />);
    await click(
      within(shelf("RO Purifiers")).getByRole("button", { name: /See all/ }),
    );
    expect(screen.getByText("7 guides in RO Purifiers")).toBeTruthy();
  });

  it("Browse all shows every guide 12 at a time", async () => {
    render(<AquaBlogComponent initialBlogs={blogs} />);
    await click(screen.getByRole("button", { name: /Browse all 30 guides/ }));
    expect(address()).toBe("/blogs?view=grid");
    expect(cardTitles()).toHaveLength(12);
    await click(screen.getByRole("button", { name: /Show 12 more/ }));
    expect(cardTitles()).toHaveLength(24);
    await click(screen.getByRole("button", { name: /Show 6 more/ }));
    expect(cardTitles()).toHaveLength(30);
  });

  it("opens a shared search link and returns to the library", async () => {
    router.query = { q: "tds" };
    render(<AquaBlogComponent initialBlogs={blogs} />);
    expect(cardTitles()).toEqual(["Guide 7 about TDS"]);
    expect(screen.getByText(/1 guide matching “tds”/)).toBeTruthy();

    await click(screen.getByRole("button", { name: "Back to library" }));
    expect(screen.getByRole("list", { name: "Featured list" })).toBeTruthy();
    expect(address()).toBe("/blogs");
  });

  it("sorts quick reads first", async () => {
    render(<AquaBlogComponent initialBlogs={blogs} />);
    await act(async () => {
      fireEvent.change(screen.getByRole("combobox"), {
        target: { value: "quick" },
      });
    });
    expect(cardTitles().slice(0, 2)).toEqual(["Guide 0", "Guide 1"]);
    expect(address()).toBe("/blogs?sort=quick");
  });

  it("previews summary and key points, steps with arrows, closes on Escape", async () => {
    render(<AquaBlogComponent initialBlogs={blogs} />);
    await click(
      within(shelf("RO Purifiers")).getByRole("button", {
        name: "Quick preview: Guide 2",
      }),
    );

    const dialog = screen.getByRole("dialog", { name: "Guide 2" });
    expect(within(dialog).getByText("Summary of guide 2")).toBeTruthy();
    expect(within(dialog).getByText("Point A2")).toBeTruthy();
    expect(within(dialog).getByText("1 of 7")).toBeTruthy();
    expect(
      within(dialog).getByRole("link", { name: /Read the full guide/ }),
    ).toHaveAttribute("href", "/blog/post-2");

    await act(async () => {
      fireEvent.keyDown(window, { key: "ArrowRight" });
    });
    expect(await screen.findByRole("dialog", { name: "Guide 6" })).toBeTruthy();

    await act(async () => {
      fireEvent.keyDown(window, { key: "Escape" });
    });
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("'/' focuses search", () => {
    render(<AquaBlogComponent initialBlogs={blogs} />);
    fireEvent.keyDown(document.body, { key: "/" });
    expect(document.activeElement).toBe(screen.getByRole("searchbox"));
  });

  it("offers a way back when nothing matches", async () => {
    render(<AquaBlogComponent initialBlogs={blogs} />);
    await act(async () => {
      fireEvent.change(screen.getByRole("searchbox"), {
        target: { value: "zzzz" },
      });
    });
    expect(screen.getByText("No matching guides")).toBeTruthy();
    await click(screen.getByRole("button", { name: "Show all guides" }));
    expect(screen.getByRole("list", { name: "Featured list" })).toBeTruthy();
  });

  it("the spotlight advances on its own and stops when paused", async () => {
    vi.useFakeTimers();
    render(<AquaBlogComponent initialBlogs={blogs} />);
    const tabs = () =>
      screen.getAllByRole("tab").map((t) => t.getAttribute("aria-selected"));
    expect(tabs()[0]).toBe("true");

    await act(async () => {
      vi.advanceTimersByTime(SPOTLIGHT_MS + 10);
    });
    expect(tabs()[1]).toBe("true");

    await click(screen.getByRole("button", { name: "Pause slideshow" }));
    await act(async () => {
      vi.advanceTimersByTime(SPOTLIGHT_MS * 3);
    });
    expect(tabs()[1]).toBe("true");

    await click(screen.getByRole("button", { name: "Next guide" }));
    expect(tabs()[2]).toBe("true");
  });
});
