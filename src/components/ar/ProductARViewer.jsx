// Full-screen 3D viewer that also starts AR (WebXR or Scene Viewer on
// Android, Quick Look on iPhone). Client only; loads <model-viewer> itself.

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { RotateCcw, ScanLine, X } from "lucide-react";
import { lockScroll } from "@/utils/scrollLock";
import { cm, isPhoneOrTablet, PLACEMENT_COPY } from "@/utils/productAr";

let library;
const loadLibrary = () => {
  library ??= import("@google/model-viewer").catch((error) => {
    // A failed download may work on the next try.
    library = undefined;
    throw error;
  });
  return library;
};

const hasWebGL = () => {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return Boolean(gl);
  } catch {
    return false;
  }
};

const MESSAGES = {
  webgl:
    "This browser can't show 3D models. The photos and measurements on this page still apply.",
  load: "The 3D model didn't load. Check your connection and try again.",
  ar: "The camera view couldn't start. Allow camera access if your phone asks, or keep looking at the model here in 3D.",
};

const ProductARViewer = ({ ar, title, image, wantsAr = false, onClose }) => {
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const modelRef = useRef(null);
  const [attempt, setAttempt] = useState(0);
  // loading | ready | failed
  const [status, setStatus] = useState("loading");
  const [libraryReady, setLibraryReady] = useState(false);
  const [problem, setProblem] = useState("");
  const [progress, setProgress] = useState(0);
  const [canPlace, setCanPlace] = useState(false);
  // What the shopper sees over the camera: scanning | placed | lost
  const [session, setSession] = useState("");
  const copy = PLACEMENT_COPY[ar.placement];

  const fail = useCallback((reason) => {
    setStatus("failed");
    setProblem(reason);
  }, []);

  // Focus, Escape, background lock.
  useEffect(() => {
    const layer = dialogRef.current;
    const unlock = lockScroll(layer);
    const previous = document.activeElement;
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
      if (event.key !== "Tab") return;
      const items = [
        ...layer.querySelectorAll("button:not([disabled]), model-viewer"),
      ];
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      unlock();
      previous?.focus?.({ preventScroll: true });
    };
  }, [onClose]);

  useEffect(() => {
    let live = true;
    const start = async () => {
      if (!hasWebGL()) {
        if (live) fail("webgl");
        return;
      }
      try {
        await loadLibrary();
        if (live) setLibraryReady(true);
      } catch {
        if (live) fail("load");
      }
    };
    void start();
    return () => {
      live = false;
    };
  }, [attempt, fail]);

  useEffect(() => {
    const model = modelRef.current;
    if (!libraryReady || !model) return undefined;
    let recheck;
    const handlers = {
      load: () => {
        setStatus("ready");
        const check = () => setCanPlace(Boolean(model.canActivateAR));
        check();
        // Support is looked up asynchronously and can finish after the load.
        clearTimeout(recheck);
        recheck = setTimeout(check, 1000);
      },
      error: (event) =>
        fail(event.detail?.type === "webglcontextlost" ? "webgl" : "load"),
      progress: (event) => setProgress(event.detail?.totalProgress || 0),
      "ar-status": (event) => {
        const next = event.detail?.status;
        if (next === "session-started") {
          setProblem("");
          setSession("scanning");
        } else if (next === "object-placed") setSession("placed");
        else if (next === "failed") {
          setSession("");
          setProblem("ar");
        } else if (next === "not-presenting") setSession("");
      },
      "ar-tracking": (event) =>
        setSession((current) => {
          if (!current) return current;
          if (event.detail?.status === "not-tracking") return "lost";
          return current === "lost" ? "placed" : current;
        }),
    };
    Object.entries(handlers).forEach(([name, run]) =>
      model.addEventListener(name, run),
    );
    return () => {
      clearTimeout(recheck);
      Object.entries(handlers).forEach(([name, run]) =>
        model.removeEventListener(name, run),
      );
    };
  }, [libraryReady, attempt, fail]);

  const retry = () => {
    setStatus("loading");
    setProblem("");
    setProgress(0);
    setAttempt((n) => n + 1);
  };
  const place = () => {
    setProblem("");
    // Rejects when the shopper refuses the camera or closes the prompt.
    Promise.resolve(modelRef.current?.activateAR()).catch(() =>
      setProblem("ar"),
    );
  };

  const { width, depth, height } = ar.dimensions;
  const guide = {
    scanning: copy.scan,
    placed: "Drag to move it. Turn it with two fingers. Walk around it.",
    lost: "Lost track of the room. Hold still, then move slowly.",
  }[session];

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={`${title} in 3D`}
      className="fixed inset-0 z-[120] flex flex-col bg-[#eef2f5] pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]"
    >
      <div className="flex items-start justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <p className="truncate text-[15px] font-semibold text-[var(--aq-navy)]">
            {title}
          </p>
          <p className="text-[13px] tabular-nums text-[var(--aq-ink-2)]">
            {cm(width)} wide, {cm(depth)} deep, {cm(height)} high
          </p>
        </div>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close 3D view"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-[var(--aq-navy)] ring-1 ring-[var(--aq-line)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)]"
        >
          <X size={20} />
        </button>
      </div>

      <div className="relative min-h-0 flex-1">
        {libraryReady && status !== "failed" ? (
          <model-viewer
            key={attempt}
            ref={modelRef}
            // model-viewer remembers failed downloads by URL, so a retry needs a
            // new one.
            src={attempt ? `${ar.glb}?retry=${attempt}` : ar.glb}
            ios-src={ar.usdz || undefined}
            poster={ar.poster || image || undefined}
            alt={`3D model of ${title}`}
            // Must be `true`: React sets this as a property, where "" means off.
            ar={true}
            ar-modes="webxr scene-viewer quick-look"
            ar-scale="fixed"
            ar-placement={ar.placement === "wall" ? "wall" : "floor"}
            camera-controls=""
            touch-action="none"
            camera-orbit="25deg 80deg auto"
            interaction-prompt="none"
            shadow-intensity={ar.placement === "wall" ? "0" : "0.8"}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              backgroundColor: "transparent",
            }}
          >
            {/* Our own button below starts AR; this hides the built-in one. */}
            <span slot="ar-button" hidden />
            <span slot="progress-bar" hidden />
            {guide ? (
              <p
                role="status"
                className="absolute inset-x-4 top-16 mx-auto max-w-sm rounded-2xl bg-white/95 px-4 py-3 text-center text-[14px] font-medium leading-5 text-[var(--aq-navy)] shadow-[var(--ak-shadow-2)]"
              >
                {guide}
              </p>
            ) : null}
          </model-viewer>
        ) : null}
        {status === "loading" ? (
          <p
            role="status"
            className="pointer-events-none absolute inset-x-0 bottom-4 text-center text-[13px] text-[var(--aq-ink-2)]"
          >
            Loading the model{" "}
            <span className="tabular-nums">{Math.round(progress * 100)}%</span>
          </p>
        ) : null}
        {status === "failed" ? (
          <div className="absolute inset-0 grid place-content-center justify-items-center gap-4 px-6 text-center">
            <p
              role="alert"
              className="max-w-sm text-[15px] leading-6 text-[var(--aq-ink-2)]"
            >
              {MESSAGES[problem]}
            </p>
            {problem === "load" ? (
              <button
                type="button"
                onClick={retry}
                className="inline-flex h-12 items-center gap-2 rounded-full bg-[var(--aq-navy)] px-5 text-[14px] font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)] focus-visible:ring-offset-2"
              >
                <RotateCcw size={17} aria-hidden="true" />
                Try again
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Fixed height, so nothing moves while the model loads. */}
      <div className="flex min-h-[132px] flex-col items-center justify-center gap-3 px-4 py-4 text-center">
        {status === "failed" ? null : canPlace ||
          (status === "loading" && isPhoneOrTablet()) ? (
          <>
            <p
              className="max-w-md text-[13px] leading-5 text-[var(--aq-ink-2)]"
              role={problem ? "alert" : undefined}
            >
              {problem ? MESSAGES[problem] : `${copy.scan} ${copy.note}`}
            </p>
            <button
              type="button"
              onClick={place}
              disabled={!canPlace}
              className="inline-flex h-12 items-center gap-2 rounded-full bg-[var(--aq-navy)] px-6 text-[14px] font-semibold text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)] focus-visible:ring-offset-2 disabled:opacity-45"
            >
              <ScanLine size={17} aria-hidden="true" />
              View in your space
            </button>
          </>
        ) : (
          <p className="max-w-md text-[13px] leading-5 text-[var(--aq-ink-2)]">
            {isPhoneOrTablet()
              ? "This phone or browser doesn't support placing products in your room. Try Chrome on Android or Safari on iPhone."
              : wantsAr
                ? "Placing it in your room needs a phone. Open this page on your phone and tap View in your space."
                : "Drag to turn it, scroll to zoom."}
          </p>
        )}
      </div>
    </div>,
    document.body,
  );
};

export default ProductARViewer;
