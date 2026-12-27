import { useEffect, useId, useRef, useState } from "react";
import { Dialog } from "@headlessui/react";
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  MotionConfig,
  useIsPresent,
  useReducedMotion,
} from "framer-motion";
import { Loader2, Mail, X } from "lucide-react";
import GoogleMark from "@/components/auth/GoogleMark";
import { isFirebaseConfigured } from "@/lib/firebase/client";
import { pickGoogleAccount } from "@/services/googleAuth";
import InvoiceServiceOperations, {
  isValidInvoiceEmail,
} from "@/services/invoice";
import { getDocumentKind } from "@/utils/invoice/documentKind";
import styles from "@/styles/invoice-share-dialog.module.css";
import warranty from "@/styles/warranty-email-dialog.module.css";

const EASE_OUT = [0.22, 1, 0.36, 1];
const TRAVEL = { type: "spring", stiffness: 320, damping: 34, mass: 0.9 };

const PICKER_CLOSED = [
  "auth/popup-closed-by-user",
  "auth/cancelled-popup-request",
];

const isPhone = () =>
  Boolean(window.matchMedia?.("(max-width: 580px)")?.matches);

// The tick is drawn only once the server has registered the email.
const WarrantySeal = ({ done }) => {
  const reduceMotion = useReducedMotion();
  return (
    <div
      className={`${styles.headingIcon} ${done ? warranty.sealDone : warranty.seal}`}
      aria-hidden="true"
    >
      <svg
        width="25"
        height="25"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
        {done ? (
          <motion.path
            d="m9 12 2 2 4-4"
            initial={reduceMotion ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.32, delay: 0.24, ease: EASE_OUT }}
          />
        ) : null}
      </svg>
    </div>
  );
};

const WarrantyPanel = ({ invoice, forAi, onClose, email, setEmail }) => {
  // While it animates out the dialog is already closed for focus and keyboard.
  const isPresent = useIsPresent();
  const layoutId = useId();
  const panelRef = useRef(null);
  const mounted = useRef(false);
  const [phone] = useState(isPhone);
  const [panelHeight, setPanelHeight] = useState(undefined);
  const [verified, setVerified] = useState(false);
  const [saving, setSaving] = useState(false);
  const [picking, setPicking] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState("");
  const [error, setError] = useState("");

  const done = Boolean(registeredEmail);
  const busy = saving || picking;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const products = invoice?.products || [];
  const productName = products[0]?.productName || "Your purchase";
  const documentName = getDocumentKind(invoice).name.toLowerCase();
  const reference = invoice?.invoice_no ? (
    <>
      {documentName} <strong>{invoice.invoice_no}</strong>
    </>
  ) : (
    `this ${documentName}`
  );
  const hidden = phone ? { opacity: 0, y: "100%" } : { opacity: 0, y: 16 };

  const close = () => {
    if (!saving) onClose(done);
  };

  const save = async (request, savedEmail, fromGoogle) => {
    setSaving(true);
    setError("");
    try {
      await request();
      // Keep the popup's size, so the confirmation doesn't make it jump.
      setPanelHeight(panelRef.current?.offsetHeight);
      setVerified(fromGoogle);
      setRegisteredEmail(savedEmail);
    } catch (failure) {
      setError(
        failure?.response?.data?.message ||
          "We could not register your email. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  // Google shows the accounts on this device; a website can't list them itself.
  const chooseGoogleAccount = async () => {
    if (busy) return;
    setPicking(true);
    setError("");
    let account = null;
    try {
      account = await pickGoogleAccount();
    } catch (failure) {
      if (!PICKER_CLOSED.includes(failure?.code)) {
        setError("We could not open Google. Please type your email instead.");
      }
    } finally {
      setPicking(false);
    }
    // Closing the popup while Google is open cancels the choice.
    if (!account || !mounted.current) return;
    setEmail(account.email);
    await save(
      () =>
        InvoiceServiceOperations.registerWarrantyGoogleAccount(
          invoice.id,
          account.firebaseIdToken,
        ),
      account.email,
      true,
    );
  };

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    if (!isValidInvoiceEmail(email)) {
      setError("Enter a valid email address.");
      return;
    }
    await save(
      () => InvoiceServiceOperations.registerWarrantyEmail(invoice.id, email),
      email.trim(),
      false,
    );
  };

  return (
    <Dialog
      static
      open={isPresent}
      onClose={close}
      className={styles.dialogRoot}
    >
      <motion.div
        className={`${styles.backdrop} ${warranty.backdrop}`}
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
      />
      <motion.div layoutScroll layoutRoot className={styles.viewport}>
        <div className={styles.positioner}>
          {/* Outside Dialog.Panel, which has its own "transition" prop. */}
          <motion.div
            className={warranty.motion}
            initial={hidden}
            animate={{ opacity: 1, y: 0 }}
            exit={{ ...hidden, transition: { duration: 0.18 } }}
            transition={{ duration: phone ? 0.36 : 0.28, ease: EASE_OUT }}
          >
            <Dialog.Panel
              ref={panelRef}
              className={`${styles.panel} ${warranty.panel}`}
              style={{ minHeight: panelHeight }}
            >
              <button
                type="button"
                className={styles.closeButton}
                onClick={close}
                disabled={saving}
                aria-label="Close warranty registration"
              >
                <X aria-hidden="true" />
              </button>
              <WarrantySeal done={done} />
              <Dialog.Title className={`${styles.title} ${warranty.title}`}>
                {done
                  ? "Email registered"
                  : forAi
                    ? "Register your email to ask AI"
                    : "Register your email for warranty"}
              </Dialog.Title>
              <Dialog.Description
                className={`${styles.description} ${warranty.description}`}
                aria-live="polite"
              >
                {done ? (
                  <>This email is now registered for warranty on {reference}.</>
                ) : forAi ? (
                  <>
                    Add your email once to register the warranty for {reference}
                    . Your question will open right after.
                  </>
                ) : (
                  <>
                    Add your email to register the warranty for the products on{" "}
                    {reference}.
                  </>
                )}
              </Dialog.Description>

              <LayoutGroup id={layoutId}>
                {done ? (
                  <div className={warranty.done}>
                    <motion.div
                      className={warranty.card}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.22 }}
                    >
                      <div className={warranty.cardItem}>
                        <strong>
                          {productName}
                          {products.length > 1
                            ? ` + ${products.length - 1} more`
                            : ""}
                        </strong>
                        <span>{invoice?.invoice_no}</span>
                      </div>
                      <motion.div
                        layoutId="email"
                        className={warranty.emailRow}
                        transition={TRAVEL}
                      >
                        <Mail aria-hidden="true" />
                        <span>{registeredEmail}</span>
                      </motion.div>
                      <motion.p
                        className={warranty.source}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.2, delay: 0.34 }}
                      >
                        {verified
                          ? "Verified with Google"
                          : `Saved to this ${documentName}`}
                      </motion.p>
                    </motion.div>
                    <div className={styles.confirmActions}>
                      <button
                        type="button"
                        className={`${styles.primaryButton} ${warranty.button}`}
                        onClick={close}
                        autoFocus
                      >
                        {forAi ? "Continue to AI" : "View invoice"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={submit} noValidate>
                    {isFirebaseConfigured() ? (
                      <div className={styles.confirmActions}>
                        <button
                          type="button"
                          className={`${styles.googleButton} ${warranty.button}`}
                          onClick={chooseGoogleAccount}
                          disabled={busy}
                        >
                          <GoogleMark />
                          {picking
                            ? "Waiting for Google…"
                            : "Choose your Gmail account"}
                        </button>
                      </div>
                    ) : null}
                    <div
                      className={`${styles.deliveryField} ${warranty.field}`}
                    >
                      <label htmlFor="warranty-email">
                        {isFirebaseConfigured()
                          ? "Or type your email address"
                          : "Email address"}
                      </label>
                      <motion.div layoutId="email" transition={TRAVEL}>
                        <Mail aria-hidden="true" />
                        <input
                          id="warranty-email"
                          type="email"
                          inputMode="email"
                          autoComplete="email"
                          placeholder="you@example.com"
                          value={email}
                          onChange={(event) => setEmail(event.target.value)}
                          disabled={busy}
                          aria-invalid={Boolean(error)}
                          aria-describedby="warranty-email-message"
                        />
                      </motion.div>
                    </div>
                    <p
                      id="warranty-email-message"
                      className={`${warranty.message} ${error ? warranty.messageError : ""}`}
                      role={error ? "alert" : undefined}
                    >
                      {error ||
                        `One email can be registered per ${documentName}.`}
                    </p>
                    <div className={styles.confirmActions}>
                      <button
                        type="submit"
                        className={`${styles.primaryButton} ${warranty.button}`}
                        disabled={busy}
                      >
                        {saving ? (
                          <Loader2 className={styles.spinner} />
                        ) : (
                          <Mail />
                        )}
                        {saving ? "Registering…" : "Register email"}
                      </button>
                      <button
                        type="button"
                        className={`${styles.cancelButton} ${warranty.button}`}
                        onClick={close}
                        disabled={saving}
                      >
                        Maybe later
                      </button>
                    </div>
                  </form>
                )}
              </LayoutGroup>
            </Dialog.Panel>
          </motion.div>
        </div>
      </motion.div>
    </Dialog>
  );
};

// When it opens is decided by useWarrantyGate. onClose gets true once an email
// is registered; forAi means the customer was about to ask AI something.
const WarrantyEmailDialog = ({ invoice, open, forAi = false, onClose }) => {
  // Kept here so a half-typed email survives closing the popup.
  const [email, setEmail] = useState(invoice?.customer_email || "");
  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {open ? (
          <WarrantyPanel
            key="warranty"
            invoice={invoice}
            forAi={forAi}
            onClose={onClose}
            email={email}
            setEmail={setEmail}
          />
        ) : null}
      </AnimatePresence>
    </MotionConfig>
  );
};

export default WarrantyEmailDialog;
