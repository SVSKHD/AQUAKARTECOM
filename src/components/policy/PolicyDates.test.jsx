import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import PolicyDates from "./PolicyDates";
import { POLICY_DATES, formatPolicyDate } from "@/constants/policyDates";

describe("PolicyDates", () => {
  it("formats ISO dates without locale or timezone drift", () => {
    expect(formatPolicyDate("2026-12-05")).toBe("5 December 2026");
    expect(formatPolicyDate("2024-08-06")).toBe("6 August 2024");
  });

  it("shows since and last-updated with machine-readable times", () => {
    const { container } = render(<PolicyDates {...POLICY_DATES.terms} />);
    expect(screen.getByText(/In effect since/)).toHaveTextContent(
      "In effect since 6 August 2024 · Last updated 5 December 2026",
    );
    const times = [...container.querySelectorAll("time")].map((t) =>
      t.getAttribute("dateTime"),
    );
    expect(times).toEqual(["2024-08-06", "2026-12-05"]);
  });

  it("never lists an update before the policy began", () => {
    for (const { since, updated } of Object.values(POLICY_DATES)) {
      expect(updated >= since).toBe(true);
    }
  });
});
