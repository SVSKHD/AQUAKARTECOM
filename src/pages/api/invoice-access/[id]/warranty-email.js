import {
  backendInvoiceRequest,
  clientIp,
  createVisitorLimiter,
  getInvoiceAccessToken,
  isSameOriginRequest,
  pipeJsonResponse,
} from "@/utils/server/invoiceAccess";

const allowVisitor = createVisitorLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
});

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store, max-age=0");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res
      .status(405)
      .json({ success: false, message: "Method not allowed" });
  }
  if (!isSameOriginRequest(req)) {
    return res
      .status(403)
      .json({ success: false, message: "Invalid request origin" });
  }
  if (!allowVisitor(clientIp(req))) {
    res.setHeader("Retry-After", "900");
    return res.status(429).json({
      success: false,
      message: "Too many attempts. Please try again later.",
    });
  }
  try {
    const path = `/${encodeURIComponent(String(req.query.id || ""))}/warranty-email`;
    const access = { "x-invoice-access": getInvoiceAccessToken(req) };
    // Picked from Google's account list, or typed in.
    const firebaseIdToken = String(req.body?.firebaseIdToken || "");
    const response = firebaseIdToken
      ? await backendInvoiceRequest(`${path}/google`, {
          method: "POST",
          headers: { ...access, Authorization: `Bearer ${firebaseIdToken}` },
        })
      : await backendInvoiceRequest(path, {
          method: "POST",
          headers: access,
          body: JSON.stringify({ email: String(req.body?.email || "") }),
        });
    return pipeJsonResponse(response, res);
  } catch {
    return res
      .status(502)
      .json({ success: false, message: "Warranty service is unavailable" });
  }
}
