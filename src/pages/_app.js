import "@/styles/globals.css";
import { installPageTransitions } from "@/utils/pageTransition";
import "@/styles/aqua-loader.css";
import "@/styles/mobile-viewport.css";
import "@/styles/product-loader-fixes.css";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { Provider } from "react-redux";
import { createStore } from "redux";
import rootReducer from "@/store";
import { persistStore, persistReducer } from "redux-persist";
import storage from "redux-persist/lib/storage";
import { useRouter } from "next/router";
import Script from "next/script";
import {
  Bricolage_Grotesque,
  Plus_Jakarta_Sans,
  Roboto_Mono,
} from "next/font/google";
import AquaAppLoader from "@/components/common/AquaAppLoader";
import { AuthProvider } from "@/context/AuthContext";
import { startAnalyticsVisit } from "@/services/analyticsTracker";
import { rememberCampaign } from "@/utils/campaignTag";

const robotoMono = Roboto_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-roboto-mono",
});
// The same faces as the Aqua home (src/app/layout.tsx), so every page reads
// as one product: Jakarta for text, Bricolage for display headings.
const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-jakarta",
});
const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-bricolage",
});
// Mounted here, not in AquaLayout, so the conversation and any in-flight reply
// survive client-side navigation between pages.
const AssistantWidget = dynamic(
  () => import("@/components/assistant/AssistantWidget"),
  { ssr: false },
);
const Toaster = dynamic(() => import("sonner").then((mod) => mod.Toaster), {
  ssr: false,
});

const GA_ID = "G-FS41RRVRD4";
const ROUTE_LOADER_DELAY_MS = 220;
const ROUTE_LOADER_MIN_MS = 0;
// Transient UI flags must not survive reloads, or a dialog left open renders
// on the client but not the server and breaks hydration.
const persistConfig = {
  key: "root",
  storage,
  blacklist: [
    "toastNotify",
    "favDrawer",
    "cartDrawer",
    "authDialog",
    "userDataDrawer",
    "addressDialog",
    "assistant",
  ],
};
const persistedReducer = persistReducer(persistConfig, rootReducer);
const store = createStore(persistedReducer);
// Rehydrate only after mount (see persistor.persist() effect below) so the first
// client render matches the server HTML.
const persistor = persistStore(store, { manualPersist: true });
const routePathname = (url = "") => url.split("?")[0].split("#")[0];
const isDashboardTabChange = (from, to) =>
  from.startsWith("/dashboard") && routePathname(to).startsWith("/dashboard");

export default function App({ Component, pageProps }) {
  const router = useRouter();
  const [routeLoading, setRouteLoading] = useState(false);
  const [appReady, setAppReady] = useState(false);
  const loaderTimerRef = useRef(null);
  const loaderStartedAtRef = useRef(0);
  const routeHideTimerRef = useRef(null);
  const skipRouteLoaderRef = useRef(false);
  const analyticsStopRef = useRef(null);
  // The landing path starts the first visit; later ones come from route events.
  const initialPathRef = useRef(router.asPath);

  useEffect(() => rememberCampaign(), []);

  useEffect(() => {
    const beginVisit = (url) => {
      analyticsStopRef.current?.();
      analyticsStopRef.current = startAnalyticsVisit(url);
    };

    beginVisit(initialPathRef.current);
    router.events.on("routeChangeComplete", beginVisit);
    return () => {
      router.events.off("routeChangeComplete", beginVisit);
      analyticsStopRef.current?.();
      analyticsStopRef.current = null;
    };
  }, [router.events]);

  useEffect(() => {
    const handleRouteChange = (url) =>
      window.gtag?.("config", GA_ID, { page_path: url });
    router.events.on("routeChangeComplete", handleRouteChange);
    return () => router.events.off("routeChangeComplete", handleRouteChange);
  }, [router.events]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setAppReady(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const showRouteLoader = (url) => {
      skipRouteLoaderRef.current = isDashboardTabChange(router.asPath, url);
      if (skipRouteLoaderRef.current) {
        setRouteLoading(false);
        return;
      }
      window.clearTimeout(loaderTimerRef.current);
      window.clearTimeout(routeHideTimerRef.current);
      loaderTimerRef.current = window.setTimeout(() => {
        loaderStartedAtRef.current = Date.now();
        setRouteLoading(true);
      }, ROUTE_LOADER_DELAY_MS);
    };

    const hideRouteLoader = () => {
      if (skipRouteLoaderRef.current) {
        skipRouteLoaderRef.current = false;
        setRouteLoading(false);
        return;
      }
      window.clearTimeout(loaderTimerRef.current);
      const elapsed = Date.now() - loaderStartedAtRef.current;
      const remaining = Math.max(ROUTE_LOADER_MIN_MS - elapsed, 0);
      routeHideTimerRef.current = window.setTimeout(
        () => setRouteLoading(false),
        remaining,
      );
    };

    router.events.on("routeChangeStart", showRouteLoader);
    router.events.on("routeChangeComplete", hideRouteLoader);
    router.events.on("routeChangeError", hideRouteLoader);
    return () => {
      window.clearTimeout(loaderTimerRef.current);
      window.clearTimeout(routeHideTimerRef.current);
      router.events.off("routeChangeStart", showRouteLoader);
      router.events.off("routeChangeComplete", hideRouteLoader);
      router.events.off("routeChangeError", hideRouteLoader);
    };
  }, [router.asPath, router.events]);

  useEffect(() => {
    if (typeof window !== "undefined") persistor.persist();
  }, []);

  // Content slides in on page changes (direction-aware; see utils/pageTransition).
  // eslint-disable-next-line react-hooks/exhaustive-deps -- install once per router
  useEffect(() => installPageTransitions(router), [router.events]);
  const shouldShowLoader = !appReady || routeLoading;

  return (
    <Provider store={store}>
      <style jsx global>{`
        :root {
          --font-roboto-mono: ${robotoMono.style.fontFamily};
          --font-jakarta: ${jakarta.style.fontFamily};
          --font-bricolage: ${bricolage.style.fontFamily};
        }
      `}</style>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`}
        strategy="afterInteractive"
      />
      <Script id="ga-init" strategy="afterInteractive">{`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          window.gtag = gtag;
          gtag('js', new Date());
          gtag('config', '${GA_ID}');
        `}</Script>
      <AuthProvider>
        <div
          className={`${robotoMono.variable} ${jakarta.variable} ${bricolage.variable}`}
        >
          {!appReady ? (
            <AquaAppLoader variant="screen" message="AquaKart" subtext="" />
          ) : null}
          {routeLoading ? (
            <AquaAppLoader variant="route" message="AquaKart" subtext="" />
          ) : null}
          <main
            className="aqua-page-shell aqua-page-enter"
            data-route={router.pathname}
            aria-busy={shouldShowLoader}
            style={{
              opacity: routeLoading ? 0 : 1,
              pointerEvents: shouldShowLoader ? "none" : "auto",
              transform: "none",
              transition: routeLoading ? "none" : "opacity 180ms ease",
            }}
          >
            <Component {...pageProps} />
          </main>
          <Toaster position="top-right" richColors closeButton />
          {appReady ? <AssistantWidget pathname={router.pathname} /> : null}
        </div>
      </AuthProvider>
    </Provider>
  );
}
