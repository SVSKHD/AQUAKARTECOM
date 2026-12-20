import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MotionGlobalConfig } from "framer-motion";
import { beforeAll, describe, expect, it, vi } from "vitest";
import AquaSheet from "./AquaSheet";

beforeAll(() => {
  MotionGlobalConfig.skipAnimations = true;
});

const Harness = () => {
  const [open, setOpen] = useState(false);
  return (
    <div id="__next">
      <button type="button" onClick={() => setOpen(true)}>
        Open cart
      </button>
      <AquaSheet open={open} onClose={() => setOpen(false)} label="Cart">
        {() => (
          <>
            <button type="button">First</button>
            <button type="button" onClick={() => setOpen(false)}>
              Last
            </button>
          </>
        )}
      </AquaSheet>
    </div>
  );
};

describe("AquaSheet", () => {
  it("portals a modal dialog to <body> and focuses it", async () => {
    const user = userEvent.setup();
    const { container } = render(<Harness />);
    await user.click(screen.getByRole("button", { name: "Open cart" }));
    const dialog = await screen.findByRole("dialog", { name: "Cart" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(container.contains(dialog)).toBe(false);
    expect(dialog.contains(document.activeElement)).toBe(true);
  });

  it("keeps Tab inside, closes on Escape and returns focus", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const opener = screen.getByRole("button", { name: "Open cart" });
    opener.focus();
    await user.keyboard("{Enter}");
    const dialog = await screen.findByRole("dialog");
    await user.tab();
    await user.tab();
    await user.tab();
    expect(dialog.contains(document.activeElement)).toBe(true);
    await user.keyboard("{Escape}");
    await vi.waitFor(() => expect(document.activeElement).toBe(opener));
  });
});
