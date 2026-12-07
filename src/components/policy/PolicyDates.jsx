import { formatPolicyDate } from "@/constants/policyDates";

// "In effect since 6 August 2024 · Last updated 5 December 2026"
export default function PolicyDates({ since, updated, className = "" }) {
  return (
    <p className={`text-sm text-slate-500 ${className}`}>
      In effect since <time dateTime={since}>{formatPolicyDate(since)}</time>
      <span aria-hidden="true"> · </span>
      Last updated <time dateTime={updated}>{formatPolicyDate(updated)}</time>
    </p>
  );
}
