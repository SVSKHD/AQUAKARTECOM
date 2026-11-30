import { beforeEach, describe, expect, it, vi } from "vitest";

const { createCheckoutQuote, createCheckoutPayment } = vi.hoisted(() => ({
  createCheckoutQuote: vi.fn(),
  createCheckoutPayment: vi.fn(),
}));
vi.mock("@/services/order", () => ({
  default: { createCheckoutQuote, createCheckoutPayment },
}));

import { appliedCouponCode, startPhonePeCheckout } from "./phonepeCheckout";

const address = {
  street: "1 Road",
  city: "Hyderabad",
  state: "Telangana",
  postalCode: "500048",
};
const cart = [{ productId: "p1", quantity: 2 }];

describe("startPhonePeCheckout", () => {
  beforeEach(() => {
    createCheckoutQuote.mockReset();
    createCheckoutPayment.mockReset();
  });

  it("pays the fresh server quote, coupon included, without client prices", async () => {
    createCheckoutQuote.mockResolvedValue({
      data: { id: "s1", payableAmount: 900, coupon: { code: "SAVE" } },
    });
    createCheckoutPayment.mockResolvedValue({
      data: { id: "a1", redirectUrl: "https://pay.example/x" },
    });

    const result = await startPhonePeCheckout({
      cart,
      couponCode: "SAVE",
      address,
      token: "t",
      expectedTotal: 900,
    });

    expect(createCheckoutQuote).toHaveBeenCalledWith(
      { cart, couponCode: "SAVE" },
      "t",
    );
    const [body, token, key] = createCheckoutPayment.mock.calls[0];
    expect(body).toEqual({
      gateway: "phonepe",
      checkoutSessionId: "s1",
      shippingAddress: address,
      billingAddress: address,
    });
    expect(token).toBe("t");
    expect(key).toMatch(/^web-/);
    expect(result.redirectUrl).toBe("https://pay.example/x");
  });

  it("charges nothing when the server total differs from what was shown", async () => {
    createCheckoutQuote.mockResolvedValue({
      data: { id: "s1", payableAmount: 1050 },
    });
    const result = await startPhonePeCheckout({
      cart,
      address,
      expectedTotal: 1000,
    });
    expect(result.priceChanged).toBe(true);
    expect(result.quote.payableAmount).toBe(1050);
    expect(createCheckoutPayment).not.toHaveBeenCalled();
  });

  it("sends no coupon field when none is applied", async () => {
    createCheckoutQuote.mockResolvedValue({ id: "s1", payableAmount: 5 });
    createCheckoutPayment.mockResolvedValue({ redirectUrl: "u" });
    await startPhonePeCheckout({ cart, address, token: "t" });
    expect(createCheckoutQuote).toHaveBeenCalledWith({ cart }, "t");
  });

  it("fails clearly when PhonePe returns no page", async () => {
    createCheckoutQuote.mockResolvedValue({ id: "s1", payableAmount: 5 });
    createCheckoutPayment.mockResolvedValue({ data: { id: "a1" } });
    await expect(startPhonePeCheckout({ cart, address })).rejects.toThrow(
      "PhonePe did not return a payment page",
    );
  });

  it("reads the applied coupon from either quote shape", () => {
    expect(appliedCouponCode({ coupon: { code: "A" } })).toBe("A");
    expect(appliedCouponCode({ couponCode: "B" })).toBe("B");
    expect(appliedCouponCode(null)).toBe("");
  });
});
