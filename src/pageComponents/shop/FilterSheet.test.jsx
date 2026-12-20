import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MotionGlobalConfig } from "framer-motion";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { FilterDock, FilterSheet } from "./FilterSheet";

const Harness = ({ onReset = () => {}, onClear = () => {}, active = 0 }) => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <FilterDock
        open={open}
        onOpen={() => setOpen(true)}
        onClear={onClear}
        activeCount={active}
        resultCount={7}
      />
      <FilterSheet
        open={open}
        onClose={() => setOpen(false)}
        onReset={onReset}
        resultCount={7}
      >
        <label>
          Brand <input />
        </label>
      </FilterSheet>
    </>
  );
};

// jsdom has no layout, so the shared glass morph never settles there and the
// closing sheet stays mounted: these tests check the open state instead (the
// unmount itself was checked in a real browser).
beforeAll(() => {
  MotionGlobalConfig.skipAnimations = true;
});

describe("shop filter dock and sheet", () => {
  it("shows the result count and opens the filters from the dock", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    expect(screen.getByText("7 products")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();
    await user.click(screen.getByRole("button", { name: /open filters/i }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(screen.getByLabelText("Brand")).toBeInTheDocument();
  });

  it("closes from the close button, the view button and Escape", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const dock = () => screen.getByRole("button", { name: /open filters/i });
    const open = () =>
      user.click(screen.getByRole("button", { name: /open filters/i }));

    await open();
    await user.click(
      await screen.findByRole("button", { name: /close filters/i }),
    );
    expect(dock()).toHaveAttribute("aria-expanded", "false");

    await open();
    await user.click(
      await screen.findByRole("button", { name: /view 7 products/i }),
    );
    expect(dock()).toHaveAttribute("aria-expanded", "false");

    await open();
    await screen.findByRole("dialog");
    await user.keyboard("{Escape}");
    expect(dock()).toHaveAttribute("aria-expanded", "false");
  });

  it("resets from the sheet and clears from the dock when filters are on", async () => {
    const user = userEvent.setup();
    const onReset = vi.fn();
    const onClear = vi.fn();
    render(<Harness onReset={onReset} onClear={onClear} active={2} />);
    await user.click(
      screen.getByRole("button", { name: /clear all filters/i }),
    );
    expect(onClear).toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: /open filters/i }));
    await user.click(await screen.findByRole("button", { name: /^reset$/i }));
    expect(onReset).toHaveBeenCalled();
  });
});
