// Dates shown on the policy pages (ISO yyyy-mm-dd).
// `since`: when the policy first applied. `updated`: when its wording last
// changed. Update `updated` (and a section's `since`) with every policy change.
export const POLICY_DATES = {
  privacy: { since: "2024-08-06", updated: "2025-12-31" },
  shipping: { since: "2024-08-06", updated: "2025-12-31" },
  terms: { since: "2024-08-06", updated: "2026-12-05" },
};

// Sections of the terms that started applying later than the page itself.
export const TERMS_SECTION_SINCE = {
  "Cancellation Policy": "2026-12-05",
  "Returns & Refunds": "2026-12-05",
};

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

// "2026-12-05" -> "5 December 2026". No Date/Intl, so server and browser agree.
export const formatPolicyDate = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};
