import {
  backendInvoiceRequest,
  clientIp,
  createVisitorLimiter,
  invoiceAccessCookie,
  isSameOriginRequest,
} from "@/utils/server/invoiceAccess";

// The backend also caps wrong numbers per invoice.
const allowVisitor = createVisitorLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
});

// Opens the full invoice for whoever knows the phone number on it.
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
      message: "Too many attempts. Please try again in 15 minutes.",
    });
  }
  try {
    const response = await backendInvoiceRequest(
      `/${encodeURIComponent(String(req.query.id || ""))}/unlock`,
      {
        method: "POST",
        body: JSON.stringify({ phone: String(req.body?.phone || "") }),
      },
    );
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) return res.status(response.status).json(payload);
    if (!payload.accessToken) throw new Error("No access token");
    res.setHeader(
      "Set-Cookie",
      invoiceAccessCookie(payload.accessToken, payload.expiresIn || 1800),
    );
    return res.status(200).json({ success: true });
  } catch {
    return res
      .status(502)
      .json({ success: false, message: "Invoice service is unavailable" });
  }
}
