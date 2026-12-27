import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import useWarrantyGate from "./useWarrantyGate";

const sale = {
  id: "inv-1",
  paid_status: "paid",
  warranty_email_registered: false,
};
const setup = (invoice) => {
  const openAssistant = vi.fn();
  const closeAssistant = vi.fn();
  const { result } = renderHook(() =>
    useWarrantyGate(invoice, { openAssistant, closeAssistant }),
  );
  return { result, openAssistant, closeAssistant };
};

describe("useWarrantyGate", () => {
  it("blocks AI until an email is registered, then asks the question", () => {
    const { result, openAssistant, closeAssistant } = setup(sale);
    expect(closeAssistant).toHaveBeenCalled();
    expect(result.current.dialog).toMatchObject({ open: true, forAi: false });

    act(() => result.current.dialog.onClose(false));
    expect(result.current.dialog.open).toBe(false);

    act(() => result.current.askAssistant("Salt?", { autoSend: true }));
    expect(openAssistant).not.toHaveBeenCalled();
    expect(result.current.dialog).toMatchObject({ open: true, forAi: true });

    act(() => result.current.dialog.onClose(true));
    expect(openAssistant).toHaveBeenCalledWith("Salt?", { autoSend: true });
    expect(result.current.dialog.open).toBe(false);

    act(() => result.current.askAssistant("More?"));
    expect(openAssistant).toHaveBeenLastCalledWith("More?");
  });

  it("drops the question when the popup is closed without registering", () => {
    const { result, openAssistant } = setup(sale);
    act(() => result.current.askAssistant("Salt?"));
    act(() => result.current.dialog.onClose(false));
    expect(openAssistant).not.toHaveBeenCalled();
    expect(result.current.dialog.open).toBe(false);
  });

  it.each([
    ["no invoice yet", null],
    ["an already registered invoice", { warranty_email_registered: true }],
    ["unknown registration state", { warranty_email_registered: undefined }],
    ["a quotation", { quotation: true }],
    ["a purchase order", { po: true }],
    ["a cancelled invoice", { paid_status: "cancelled" }],
  ])("leaves AI open for %s", (_label, change) => {
    const { result, openAssistant } = setup(change && { ...sale, ...change });
    expect(result.current.dialog.open).toBe(false);
    act(() => result.current.askAssistant("Hi"));
    expect(openAssistant).toHaveBeenCalledWith("Hi");
  });
});
