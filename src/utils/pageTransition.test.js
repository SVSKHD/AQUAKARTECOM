import { afterEach, describe, expect, it, vi } from "vitest";
import { installPageTransitions, keyframesFor, pathOf } from "./pageTransition";

const fakeRouter = (asPath = "/") => {
  const handlers = {};
  return {
    asPath,
    events: {
      on: (name, fn) => (handlers[name] = fn),
      off: (name) => delete handlers[name],
    },
    emit: (name, url) => handlers[name]?.(url),
    handlers,
  };
};

describe("pageTransition", () => {
  let cleanup = () => {};
  afterEach(() => {
    cleanup();
    document.body.innerHTML = "";
  });

  it("ignores query and hash", () => {
    expect(pathOf("/shop?sort=price#top")).toBe("/shop");
  });

  it("slides from the right forward, the left back, and only fades when reduced", () => {
    expect(keyframesFor("forward", false)[0].transform).toContain("14px");
    expect(keyframesFor("back", false)[0].transform).toContain("-14px");
    expect(keyframesFor("back", true)[0]).toEqual({ opacity: 0.4 });
  });

  it("animates the content on a path change, backwards after popstate", () => {
    const main = document.createElement("main");
    main.className = "aqua-site-content";
    main.animate = vi.fn(() => ({ cancel: vi.fn() }));
    document.body.appendChild(main);
    window.matchMedia = vi.fn(() => ({ matches: false }));
    const router = fakeRouter("/shop");
    cleanup = installPageTransitions(router);

    router.emit("routeChangeComplete", "/shop?sort=price");
    expect(main.animate).not.toHaveBeenCalled();

    router.emit("routeChangeComplete", "/category/Softeners");
    expect(main.animate.mock.calls[0][0][0].transform).toContain("(14px");

    window.dispatchEvent(new PopStateEvent("popstate"));
    router.emit("routeChangeComplete", "/shop");
    expect(main.animate.mock.calls[1][0][0].transform).toContain("(-14px");

    cleanup();
    expect(router.handlers.routeChangeComplete).toBeUndefined();
  });
});
