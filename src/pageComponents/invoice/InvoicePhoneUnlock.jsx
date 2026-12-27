import { useState } from "react";
import { Loader2, LockKeyhole, LockKeyholeOpen, Phone } from "lucide-react";
import InvoiceServiceOperations from "@/services/invoice";
import styles from "@/styles/invoice.module.css";

/**
 * The lock under the quick view: the visitor completes the partly hidden phone
 * number on the invoice, and the server checks it before anything opens.
 */
const InvoicePhoneUnlock = ({ invoiceId, phoneHint, onUnlocked }) => {
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    if (phone.replace(/\D/g, "").length < 8) {
      setError("Enter the full phone number.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await InvoiceServiceOperations.unlockInvoiceWithPhone(invoiceId, phone);
      await onUnlocked?.();
    } catch (failure) {
      setError(
        failure?.response?.data?.message ||
          "We could not check that number. Please try again.",
      );
      setBusy(false);
    }
  };

  return (
    <form className={styles.phoneUnlock} onSubmit={submit} noValidate>
      <div className={styles.phoneUnlockHead}>
        <LockKeyhole size={16} aria-hidden="true" />
        <label htmlFor="invoice-phone">Enter your full phone number</label>
      </div>
      <div className={styles.phoneUnlockField}>
        <Phone size={16} aria-hidden="true" />
        <input
          id="invoice-phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          maxLength={20}
          placeholder={phoneHint}
          value={phone}
          onChange={(event) => {
            setPhone(event.target.value);
            setError("");
          }}
          disabled={busy}
          aria-invalid={Boolean(error)}
          aria-describedby="invoice-phone-message"
        />
      </div>
      <p
        id="invoice-phone-message"
        className={`${styles.phoneUnlockMessage} ${error ? styles.phoneUnlockError : ""}`}
        role={error ? "alert" : undefined}
      >
        {error || `Number on this invoice: ${phoneHint}`}
      </p>
      <button type="submit" disabled={busy}>
        {busy ? (
          <Loader2 className={styles.phoneUnlockSpinner} size={16} />
        ) : (
          <LockKeyholeOpen size={16} aria-hidden="true" />
        )}
        {busy ? "Checking…" : "Unlock full invoice"}
      </button>
    </form>
  );
};

export default InvoicePhoneUnlock;
