import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import InvoiceServiceOperations from "@/services/invoice";
import InvoicePhoneUnlock from "./InvoicePhoneUnlock";

const setup = (result) => {
  const unlock = vi
    .spyOn(InvoiceServiceOperations, "unlockInvoiceWithPhone")
    .mockImplementation(result);
  const onUnlocked = vi.fn();
  render(
    <InvoicePhoneUnlock
      invoiceId="inv1"
      phoneHint="98••••••10"
      onUnlocked={onUnlocked}
    />,
  );
  return { unlock, onUnlocked, user: userEvent.setup() };
};
const input = () => screen.getByLabelText(/phone number/i);

describe("InvoicePhoneUnlock", () => {
  beforeEach(() => vi.restoreAllMocks());

  it("shows the hint and opens the invoice with the full number", async () => {
    const { unlock, onUnlocked, user } = setup(async () => ({}));
    expect(screen.getByText(/98••••••10/)).toBeInTheDocument();
    await user.type(input(), "9876543210{Enter}");
    expect(unlock).toHaveBeenCalledWith("inv1", "9876543210");
    expect(onUnlocked).toHaveBeenCalledOnce();
  });

  it("asks for the full number before checking it", async () => {
    const { unlock, user } = setup(async () => ({}));
    await user.type(input(), "9810{Enter}");
    expect(screen.getByRole("alert")).toHaveTextContent(/full phone number/i);
    expect(unlock).not.toHaveBeenCalled();
  });

  it("stays locked and lets them retry when the number is wrong", async () => {
    const { onUnlocked, user } = setup(() =>
      Promise.reject({ response: { data: { message: "Doesn't match" } } }),
    );
    await user.type(input(), "9800000010{Enter}");
    expect(await screen.findByRole("alert")).toHaveTextContent("Doesn't match");
    expect(onUnlocked).not.toHaveBeenCalled();
    expect(input()).toBeEnabled();
  });
});
