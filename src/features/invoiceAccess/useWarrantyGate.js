import { useCallback, useEffect, useState } from "react";
import {
  getDocumentKind,
  getDocumentStatus,
} from "@/utils/invoice/documentKind";

// Only sales carry a warranty, and only until an email is registered.
export const needsWarrantyEmail = (invoice) =>
  invoice?.warranty_email_registered === false &&
  ["invoice", "receipt"].includes(getDocumentKind(invoice).type) &&
  getDocumentStatus(invoice).key !== "cancelled";

/**
 * Runs the invoice page's warranty popup. It opens with the invoice and can be
 * closed, but asking AI opens it again until an email is registered; the
 * question is kept and asked once registration is done.
 */
const useWarrantyGate = (invoice, { openAssistant, closeAssistant }) => {
  const invoiceId = invoice?.id || "";
  const [dismissedId, setDismissedId] = useState("");
  const [registeredId, setRegisteredId] = useState("");
  const [pendingQuestion, setPendingQuestion] = useState(null);

  const applies = needsWarrantyEmail(invoice);
  const locked = applies && registeredId !== invoiceId;

  // A chat left open on another page doesn't carry over to a locked invoice.
  useEffect(() => {
    if (locked) closeAssistant();
  }, [locked, closeAssistant]);

  const askAssistant = useCallback(
    (...question) => {
      if (locked) setPendingQuestion(question);
      else openAssistant(...question);
    },
    [locked, openAssistant],
  );

  const closeDialog = (registered) => {
    setDismissedId(invoiceId);
    setPendingQuestion(null);
    if (!registered) return;
    setRegisteredId(invoiceId);
    if (pendingQuestion) openAssistant(...pendingQuestion);
  };

  return {
    askAssistant,
    dialog: {
      open: locked && (dismissedId !== invoiceId || Boolean(pendingQuestion)),
      forAi: Boolean(pendingQuestion),
      onClose: closeDialog,
    },
  };
};

export default useWarrantyGate;
