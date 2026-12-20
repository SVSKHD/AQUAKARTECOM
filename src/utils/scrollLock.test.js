import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isScrollLocked, lockScroll } from "./scrollLock";

const touchMove = (target) => {
  const event = new Event("touchmove", { bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event.defaultPrevented;
};

describe("lockScroll", () => {
  let app;
  let overlay;
  beforeEach(() => {
    app = document.createElement("div");
    app.id = "__next";
    overlay = document.createElement("div");
    overlay.innerHTML =
      '<div data-testid="static">header</div><div data-testid="scroller" style="overflow-y:auto;height:50px"><div style="height:500px"></div></div><input data-testid="field" />';
    document.body.append(app, overlay);
    const scroller = overlay.querySelector('[data-testid="scroller"]');
    Object.defineProperty(scroller, "scrollHeight", { value: 500 });
    Object.defineProperty(scroller, "clientHeight", { value: 50 });
  });
  afterEach(() => {
    app.remove();
    overlay.remove();
  });

  it("never changes the document's styles", () => {
    document.documentElement.setAttribute("style", "color: red");
    const unlock = lockScroll(overlay);
    expect(document.documentElement.getAttribute("style")).toBe("color: red");
    expect(document.body.getAttribute("style")).toBeNull();
    unlock();
    document.documentElement.removeAttribute("style");
  });

  it("blocks scroll gestures outside the overlay's scrollable areas", () => {
    const unlock = lockScroll(overlay);
    expect(touchMove(app)).toBe(true);
    expect(touchMove(overlay.querySelector('[data-testid="static"]'))).toBe(
      true,
    );
    expect(
      touchMove(overlay.querySelector('[data-testid="scroller"] div')),
    ).toBe(false);
    expect(touchMove(overlay.querySelector('[data-testid="field"]'))).toBe(
      false,
    );
    unlock();
    expect(touchMove(app)).toBe(false);
  });

  it("makes the app inert, nests, and releases with the last lock", () => {
    const second = document.createElement("div");
    document.body.append(second);
    const a = lockScroll(overlay);
    const b = lockScroll(second);
    expect(app.hasAttribute("inert")).toBe(true);
    expect(isScrollLocked()).toBe(true);
    a();
    a(); // releasing twice is harmless
    expect(app.hasAttribute("inert")).toBe(true);
    b();
    expect(app.hasAttribute("inert")).toBe(false);
    expect(isScrollLocked()).toBe(false);
    second.remove();
  });

  it("leaves the app interactive for overlays rendered inside it", () => {
    const unlock = lockScroll(overlay, { inertApp: false });
    expect(app.hasAttribute("inert")).toBe(false);
    expect(isScrollLocked()).toBe(true);
    unlock();
  });
});
