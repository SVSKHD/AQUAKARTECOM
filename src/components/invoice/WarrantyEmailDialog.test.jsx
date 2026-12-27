import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { isFirebaseConfigured } from "@/lib/firebase/client";
import { pickGoogleAccount } from "@/services/googleAuth";
import InvoiceServiceOperations from "@/services/invoice";
import WarrantyEmailDialog from "./WarrantyEmailDialog";

vi.mock("@/services/googleAuth", () => ({ pickGoogleAccount: vi.fn() }));
vi.mock("@/lib/firebase/client", () => ({ isFirebaseConfigured: vi.fn() }));

const invoice = {
  id: "6a6ff135aafb698d0de9966b",
  paid_status: "paid",
  customer_email: "",
};
const show = (props) =>
  render(
    <WarrantyEmailDialog invoice={invoice} open onClose={vi.fn()} {...props} />,
  );
const title = /register your email for warranty/i;

describe("WarrantyEmailDialog", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.mocked(isFirebaseConfigured).mockReturnValue(true);
  });

  const choose = () =>
    screen.getByRole("button", { name: /choose your gmail account/i });

  it("registers the Gmail picked from Google's list", async () => {
    vi.mocked(pickGoogleAccount).mockResolvedValue({
      email: "picked@gmail.com",
      firebaseIdToken: "token-1",
    });
    const save = vi
      .spyOn(InvoiceServiceOperations, "registerWarrantyGoogleAccount")
      .mockResolvedValue({ success: true });
    const user = userEvent.setup();
    show();
    await user.click(choose());
    expect(await screen.findByText(/picked@gmail\.com/)).toBeInTheDocument();
    expect(save).toHaveBeenCalledWith(invoice.id, "token-1");
  });

  it("stays open quietly when Google's list is closed", async () => {
    vi.mocked(pickGoogleAccount).mockRejectedValue({
      code: "auth/popup-closed-by-user",
    });
    const user = userEvent.setup();
    show();
    await user.click(choose());
    await waitFor(() => expect(choose()).toBeEnabled());
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("offers typing when Google can't open", async () => {
    vi.mocked(pickGoogleAccount).mockRejectedValue({
      code: "auth/popup-blocked",
    });
    const user = userEvent.setup();
    show();
    await user.click(choose());
    expect(await screen.findByRole("alert")).toHaveTextContent(/type your/i);
  });

  it("hides the Google button when Firebase isn't configured", () => {
    vi.mocked(isFirebaseConfigured).mockReturnValue(false);
    show();
    expect(screen.queryByRole("button", { name: /gmail/i })).toBeNull();
    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
  });

  it("opens with the invoice and registers the email", async () => {
    const save = vi
      .spyOn(InvoiceServiceOperations, "registerWarrantyEmail")
      .mockResolvedValue({ success: true });
    const user = userEvent.setup();
    show();
    expect(screen.getByRole("heading", { name: title })).toBeInTheDocument();
    await user.type(screen.getByLabelText(/email address/i), "a@example.com");
    await user.click(screen.getByRole("button", { name: /register email/i }));
    expect(save).toHaveBeenCalledWith(invoice.id, "a@example.com");
    expect(
      await screen.findByRole("heading", { name: /email registered/i }),
    ).toBeInTheDocument();
  });

  it("rejects an invalid email and shows server errors", async () => {
    const save = vi
      .spyOn(InvoiceServiceOperations, "registerWarrantyEmail")
      .mockRejectedValue({
        response: { data: { message: "Already registered" } },
      });
    const user = userEvent.setup();
    show();
    const input = screen.getByLabelText(/email address/i);
    await user.type(input, "nope{Enter}");
    expect(screen.getByRole("alert")).toHaveTextContent(/valid email/i);
    expect(save).not.toHaveBeenCalled();
    await user.clear(input);
    await user.type(input, "a@example.com{Enter}");
    expect(await screen.findByText("Already registered")).toBeInTheDocument();
  });

  it("reports whether an email was registered when it closes", async () => {
    vi.spyOn(
      InvoiceServiceOperations,
      "registerWarrantyEmail",
    ).mockResolvedValue({ success: true });
    const user = userEvent.setup();
    const onClose = vi.fn();
    show({ onClose });
    await user.click(screen.getByRole("button", { name: /maybe later/i }));
    expect(onClose).toHaveBeenLastCalledWith(false);
    await user.type(screen.getByLabelText(/email address/i), "a@b.co{Enter}");
    await user.click(
      await screen.findByRole("button", { name: /view invoice/i }),
    );
    expect(onClose).toHaveBeenLastCalledWith(true);
  });

  it("names the document and its number", () => {
    const { unmount } = show({
      invoice: { ...invoice, paid_status: "unpaid", invoice_no: "AQ-77" },
    });
    expect(screen.getByRole("dialog")).toHaveAccessibleDescription(
      /products on invoice AQ-77\./,
    );
    unmount();
    show();
    expect(screen.getByRole("dialog")).toHaveAccessibleDescription(
      /products on this receipt\./,
    );
  });

  it("says why when the customer was asking AI", () => {
    show({ forAi: true });
    expect(
      screen.getByRole("heading", { name: /register your email to ask ai/i }),
    ).toBeInTheDocument();
  });
});
