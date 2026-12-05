// PhonePe from the checkout and order pages, priced by the server.
//
// A fresh quote (POST /checkout/quote) fixes the price, coupon and delivery
// charge; POST /payments then charges exactly that quote's payableAmount. The
// page never sends its own prices, so what PhonePe charges always matches the
// quote, coupon included. PhonePe returns the customer to /order/{transactionId}.
import { nanoid } from "nanoid";
import orderServiceOperations from "@/services/order";

export const appliedCouponCode = (quote) =>
  quote?.coupon?.code || quote?.couponCode || "";

const sessionIdOf = (quote) => quote?.id || quote?._id;

// cart: [{ productId, quantity }]. Resolves { quote, redirectUrl }.
// When `expectedTotal` is given and the fresh quote differs from it, nothing is
// charged: resolves { quote, priceChanged: true } so the page can show the new
// total before the customer pays.
export async function startPhonePeCheckout({
  cart,
  couponCode = "",
  address,
  token,
  expectedTotal,
}) {
  const quoted = await orderServiceOperations.createCheckoutQuote(
    { cart, ...(couponCode ? { couponCode } : {}) },
    token,
  );
  const quote = quoted?.data || quoted;
  const checkoutSessionId = sessionIdOf(quote);
  if (!checkoutSessionId) throw new Error("Unable to price your cart");

  if (
    expectedTotal !== undefined &&
    Number(quote.payableAmount) !== Number(expectedTotal)
  ) {
    return { quote, priceChanged: true };
  }

  const res = await orderServiceOperations.createCheckoutPayment(
    {
      gateway: "phonepe",
      checkoutSessionId,
      shippingAddress: address,
      billingAddress: address,
    },
    token,
    `web-${nanoid(16)}`,
  );
  const data = res?.data || res;
  const redirectUrl = data?.redirectUrl || data?.url;
  if (!redirectUrl) throw new Error("PhonePe did not return a payment page");
  return { quote, redirectUrl };
}
