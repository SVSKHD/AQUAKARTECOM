import {
  backendInvoiceRequest,
  clientIp,
  createVisitorLimiter,
  getInvoiceAccessToken,
  pipeJsonResponse,
} from "@/utils/server/invoiceAccess";

// The backend sees only this server's IP, so each visitor is limited here.
const allowVisitor = createVisitorLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 60,
});

// The link alone opens only the quick view (./preview). The full invoice needs
// the access cookie set by ./unlock (phone), ./login (Google) or an email link.
export default async function handler(req, res) {
  res.setHeader(
    "Cache-Control",
    "private, no-store, no-cache, max-age=0, must-revalidate",
  );
  res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res
      .status(405)
      .json({ success: false, message: "Method not allowed" });
  }
  if (!allowVisitor(clientIp(req))) {
    res.setHeader("Retry-After", "900");
    return res.status(429).json({
      success: false,
      message: "Too many requests. Please try again later.",
    });
  }
  const token = getInvoiceAccessToken(req);
  if (!token)
    return res
      .status(401)
      .json({ success: false, message: "Invoice access is required" });
  try {
    const response = await backendInvoiceRequest(
      `/${encodeURIComponent(String(req.query.id || ""))}`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    return pipeJsonResponse(response, res);
  } catch {
    return res
      .status(502)
      .json({ success: false, message: "Invoice service is unavailable" });
  }
}
