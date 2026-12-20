"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type PointerEvent as RPointerEvent,
} from "react";
import { useDispatch, useSelector } from "react-redux";
import dayjs from "dayjs";
import { nanoid } from "nanoid";
import {
  canDispatch,
  flowReducer,
  initialFlow,
  isPaymentLocked,
  panelOpen,
  type FlowAction,
} from "@/utils/aquaFlow";
import {
  CheckoutPaymentError,
  checkoutPaymentStatus,
  findOrder,
  placeCodOrder,
  quote,
  quoteSessionId,
  startCheckoutPayment,
  type ServerOrder,
} from "@/utils/aquaCommerce";
import { areaFromUser } from "@/utils/demandFeed";
import UserServiceOperations from "@/services/user";
import {
  editAddresses,
  hasAddress,
  sameAddress,
  toAddress,
  toAddresses,
} from "./profile";
import { aquaConfig, pickDayTheme } from "./config";
import { chatProducts } from "./replyProducts";
import { addressHardness } from "./hardnessData";
import { useAccountSync } from "./useAccountSync";
import { useAquaAuth } from "./useAquaAuth";
import { DEMO_PRODUCTS, INR, loadCatalogue, toStoreItem } from "./catalogue";
import { storage, useIsMobile, useIsTouch, useReducedMotion } from "./hooks";
import { readThinkingPref, writeThinkingPref } from "@/services/ai";
import { useAquaChat } from "./useAquaChat";
import {
  emptyPayment,
  type Address,
  type CheckoutDraft,
  type CheckoutItem,
  type Mood,
  type PayMethod,
  type PaymentInfo,
  type Product,
  type QuoteState,
  type Selection,
  type SelectionMap,
} from "./types";
import ThemeLayer from "./ThemeLayer";
import AquaHeader from "./AquaHeader";
import HistoryDock from "./HistoryDock";
import { sheetLanding, useSheetContentDrag } from "./useSheetContentDrag";
import { useEdgeSwipe } from "./useEdgeSwipe";
import { isCompareAction } from "./compareAction";
import Conversation from "./Conversation";
import WorkspacePanel from "./WorkspacePanel";
import ShopPopover, { type ShopTab } from "./ShopPopover";
import AquaTour, { TOUR_KEY } from "./AquaTour";
import type { Purchase } from "./HistoryDock";
import { getMyInvoices } from "@/services/invoice";
import { categoryId, getActiveCoupons, type ActiveCoupon } from "./coupons";
import ProfileDialog, { type ProfileTab } from "./ProfileDialog";
import ProductsDrawer from "./ProductsDrawer";
import { EMPTY_SHOP_UI, type ShopUi } from "./ShopPanel";

// A comparison started from the shop (not from a chat reply).
const SHOP_COMPARISON = "shop";

// The account's checkout address: the default when it has content, otherwise
// the first saved address that does. Always normalised (never a partial
// backend object), or null when the account has none.
const accountAddress = (
  u: { selectedAddress?: unknown; addresses?: unknown } | null | undefined,
): Address | null => {
  if (!u) return null;
  if (hasAddress(u.selectedAddress)) return toAddress(u.selectedAddress);
  return toAddresses(u.addresses).find(hasAddress) ?? null;
};
import { tabTitle } from "./pageTitle";
import BlogBar from "./BlogBar";
import DemandStrip, { SHOW_HOT_PICKS } from "./DemandStrip";
import HotPicksMap from "./HotPicksMap";
import ChatWindow from "./ChatWindow";
import BlogArtifact from "./BlogArtifact";
import ProductCard from "./ProductCard";
import BlogServiceOperations from "@/services/blog";
import { OPEN_BLOG, loadAllReads, type BlogRead } from "./blogReads";
import ProductStage from "./ProductStage";
import { parseQuickQuestions } from "./quizParse";
import { useBlogReads } from "./useBlogReads";
import type { ProfileUser } from "./profile";

// Redux slices are plain JS; describe just what Aqua reads.
type StoreItem = {
  _id: string;
  title?: string;
  price?: number;
  quantity?: number;
  photos?: unknown[];
  discountPrice?: number;
  discountPriceStatus?: boolean;
};
type UserData = {
  token?: string;
  user?: ProfileUser;
} | null;
type RootState = {
  userData: UserData;
  cartData: StoreItem[];
  favData: StoreItem[];
};

const DEFAULT_SEL: Selection = { variant: 0, qty: 1 };
// The chat / artifact divider, remembered per browser. Renamed with the
// 40 / 60 split view, so a width saved from the old side panel doesn't carry.
const SPLIT_KEY = "aqua.split.v2";
const clampSplit = (n: number) =>
  Math.min(aquaConfig.splitMax, Math.max(aquaConfig.splitMin, n));
const storePrice = (i: StoreItem) =>
  Number(
    i.discountPriceStatus && i.discountPrice ? i.discountPrice : i.price,
  ) || 0;
const storePhoto = (i: StoreItem) => {
  const p = (i.photos || [])[0] as string | { secure_url?: string } | undefined;
  return typeof p === "string" ? p : p?.secure_url;
};

export default function AquaWorkspace() {
  const reducedMotion = useReducedMotion();
  const isMobile = useIsMobile(aquaConfig.mobileBreakpoint);
  // Below 1024px (phones, iPads in portrait) a side-by-side split leaves the chat
  // ~300px wide and squeezes the panel, so the panel opens as a bottom sheet.
  const sheetLayout = useIsMobile(aquaConfig.splitBreakpoint);
  // Phones and iPads: the floating demand card swipes away instead of dragging.
  const isTouch = useIsTouch();
  const store = useDispatch();
  const userData = useSelector((s: RootState) => s.userData);
  const cart = useSelector((s: RootState) => s.cartData) || [];
  const favs = useSelector((s: RootState) => s.favData) || [];
  const token = userData?.token || null;

  // ---------- flow machine: the only owner of panel/step state ----------
  const [flow, rawDispatch] = useReducer(flowReducer, initialFlow);
  const flowRef = useRef(flow);
  const dispatch = useCallback((a: FlowAction) => {
    if (
      process.env.NODE_ENV !== "production" &&
      !canDispatch(flowRef.current, a.type)
    ) {
      console.warn(
        `[aquaFlow] "${a.type}" rejected in state "${flowRef.current.state}"`,
        a,
      );
    }
    flowRef.current = flowReducer(flowRef.current, a);
    rawDispatch(a);
  }, []);
  const open = panelOpen(flow);
  const locked = isPaymentLocked(flow);

  // ---------- catalogue ----------
  const [catalogue, setCatalogue] = useState({
    products: DEMO_PRODUCTS,
    live: false,
    loading: true,
  });
  useEffect(() => {
    const ctl = new AbortController();
    loadCatalogue(ctl.signal).then((r) => {
      if (!ctl.signal.aborted) setCatalogue({ ...r, loading: false });
    });
    return () => ctl.abort();
  }, []);
  const products = catalogue.products;
  const byId = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products],
  );
  const commerceLive = catalogue.live && !!token;

  // ---------- per-product selections (restored when a product is reopened) ----------
  const [selections, setSelections] = useState<SelectionMap>({});
  const getSel = (id: string | null) => (id && selections[id]) || DEFAULT_SEL;
  const setSel = (id: string, patch: Partial<Selection>) =>
    setSelections((m) => ({
      ...m,
      [id]: { ...(m[id] || DEFAULT_SEL), ...patch },
    }));

  // ---------- compare ----------
  const [compare, setCompare] = useState<string[]>([]);
  const compareRef = useRef(compare);
  useEffect(() => {
    compareRef.current = compare;
  }, [compare]);
  const getCompare = useCallback(() => compareRef.current, []);
  const clearCompare = useCallback(() => setCompare([]), []);
  const toggleCompare = (id: string) => {
    // Adding to compare counts as looking at it, for the history dock.
    if (!compare.includes(id) && byId.has(id))
      setViewed((v) => [id, ...v.filter((x) => x !== id)].slice(0, 12));
    setCompare((c) =>
      c.includes(id) ? c.filter((x) => x !== id) : [...c, id].slice(-3),
    );
  };

  // ---------- chat (lives outside the flow machine) ----------
  // "Show thinking" (shared with the storefront widget): off sends thinking: false.
  const [showThinking, setShowThinking] = useState(readThinkingPref);
  const toggleThinking = () =>
    setShowThinking((on) => {
      writeThinkingPref(!on);
      return !on;
    });
  // ---------- comparison artifact (panel state "compare") ----------
  // The reply whose comparison is open, and the product opened from it (its
  // back button returns to the comparison).
  const [comparison, setComparison] = useState<{
    messageId: string;
    ids: string[];
  } | null>(null);
  const [comparedOrigin, setComparedOrigin] = useState<string | null>(null);
  const [dockOpen, setDockOpen] = useState(false);
  const [shop, setShop] = useState<ShopTab | null>(null);
  // Mobile sheet: full or peek (see the mobile sheet section below).
  const [sheet, setSheet] = useState<"full" | "peek">("full");
  const [toast, setToast] = useState("");
  const toastT = useRef<ReturnType<typeof setTimeout>>(undefined);
  const showToast = (t: string) => {
    clearTimeout(toastT.current);
    setToast(t);
    toastT.current = setTimeout(() => setToast(""), 2200);
  };
  const openComparison = (messageId: string, ids: string[]) => {
    if (!canDispatch(flowRef.current, "COMPARE")) return;
    setComparison({ messageId, ids });
    setComparedOrigin(null);
    setDockOpen(false);
    setShop(null);
    setSheet("full");
    dispatch({ type: "COMPARE" });
  };
  const openComparisonRef = useRef(openComparison);
  useEffect(() => {
    openComparisonRef.current = openComparison;
  });
  const onCompared = useCallback(
    (messageId: string, ids: string[]) =>
      openComparisonRef.current(messageId, ids),
    [],
  );

  const chat = useAquaChat({
    products,
    getCompare,
    clearCompare,
    onCompared,
    reducedMotion,
    thinking: showThinking,
    token,
    owner: (token && userData?.user?._id) || null,
    // The backend rejected the stored token: sign out properly instead of
    // showing a logged-in customer the guest limits.
    onSessionExpired: () => {
      store({ type: "LOGOUT", payload: null });
      showToast("Your session expired. Please log in again.");
    },
    // The chat on screen before a refresh came back: show it, not the welcome screen.
    onResumed: () => {
      if (flowRef.current.state === "welcome") dispatch({ type: "SEND" });
    },
  });

  // Browser tab: the active chat's title, or the platform on a new chat.
  useEffect(() => {
    document.title = tabTitle(chat.title);
  }, [chat.title]);

  // ---------- UI chrome ----------
  const [theme, setTheme] = useState<"light" | "dark">(() =>
    storage.get("aqua.theme") === "dark" ? "dark" : "light",
  );
  const [dayTheme] = useState(() => pickDayTheme());
  const auth = useAquaAuth(token);
  const refreshAccount = useAccountSync(token);
  // The welcome card's hardness reading starts from the saved home address.
  const homeHardness = token
    ? addressHardness(accountAddress(userData?.user))
    : null;
  const userName =
    (token && (userData?.user?.name || userData?.user?.firstName)) || null;
  useEffect(() => storage.set("aqua.theme", theme), [theme]);
  // Sign-in from the header fails out of sight of the dock: say why in a toast too.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- auth.error is owned by useAquaAuth (no error callback); the toast also starts a timer, so it can't be derived during render
    if (auth.error) showToast(auth.error);
  }, [auth.error]);
  const [split, setSplit] = useState(() =>
    clampSplit(Number(storage.get(SPLIT_KEY)) || aquaConfig.splitDefault),
  );
  const [dragging, setDragging] = useState(false);
  // The hot-picks feed is showing (its bubble opens the sidebar on touch).
  const [hotPicks, setHotPicks] = useState(false);
  // Blog reads: a floating, movable bar until it's closed, then a dock section.
  const reads = useBlogReads();
  const [readsDocked, setReadsDocked] = useState(
    () => storage.get("aqua.reads.docked") === "1",
  );
  const [readsFocus, setReadsFocus] = useState<string | null>(null);
  const dockReads = (docked: boolean) => {
    setReadsDocked(docked);
    storage.set("aqua.reads.docked", docked ? "1" : "0");
  };
  // Profile dialog (signed in only), open on one of its tabs.
  const [profileTab, setProfileTab] = useState<ProfileTab | null>(null);
  const openProfile = (tab: ProfileTab = "profile") => {
    if (!token) return void auth.signIn();
    setDockOpen(false);
    setShop(null);
    setProfileTab(tab);
    void refreshAccount();
  };
  // Signed out: the profile dialog closes (adjusted during render).
  if (!token && profileTab !== null) setProfileTab(null);
  // The drawer listing every product an answer names (their ids).
  const [answerProducts, setAnswerProducts] = useState<string[] | null>(null);
  // The hot-picks heatmap (orders by area), opened from the Hot picks card.
  const [hotMap, setHotMap] = useState(false);
  // A blog post open in the artifact box, and every post for related reads.
  const [blog, setBlog] = useState<BlogRead | null>(null);
  const [allReads, setAllReads] = useState<BlogRead[]>([]);
  // Split view: the chat popped out of its box into a floating window.
  // Remembered per browser. Only used once a chat has messages (after mount),
  // so the server's "docked" never meets a different first client render.
  const [chatDetached, setChatDetached] = useState(
    () => storage.get("aqua.chat.detached") === "1",
  );
  const detachChat = (v: boolean) => {
    setChatDetached(v);
    storage.set("aqua.chat.detached", v ? "1" : "0");
  };
  // The products drawer lists an answer's products, or (asked to compare
  // without picks) every product in the chat to pick from.
  const [answerMode, setAnswerMode] = useState<"answer" | "compare">("answer");
  const [focused, setFocused] = useState(false);
  const [greeting, setGreeting] = useState(true);
  const greetT = useRef<ReturnType<typeof setTimeout>>(undefined);
  const greet = useCallback(() => {
    clearTimeout(greetT.current);
    setGreeting(true);
    greetT.current = setTimeout(() => setGreeting(false), 3200);
  }, []);
  useEffect(() => {
    greetT.current = setTimeout(() => setGreeting(false), 3200);
    return () => {
      clearTimeout(greetT.current);
      clearTimeout(toastT.current);
    };
  }, []);

  // Products the customer opened, newest first, for the history dock. Kept per
  // account across refreshes and new chats; a guest's list lasts for this visit.
  const viewedKey = token
    ? `aqua.viewed.${userData?.user?._id || userData?.user?.email || "me"}`
    : null;
  // The list and the key it belongs to change together, so a login never writes
  // one account's list under another's key.
  const [viewedState, setViewedState] = useState<{
    key: string | null;
    ids: string[];
  }>({ key: null, ids: [] });
  const viewed = viewedState.ids;
  const setViewed = (fn: (ids: string[]) => string[]) =>
    setViewedState((s) => ({ ...s, ids: fn(s.ids) }));
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads localStorage, which must happen after mount (SSR hydration, AGENTS.md)
    setViewedState((s) => {
      if (s.key === viewedKey) return s;
      if (!viewedKey) return { key: null, ids: [] };
      let stored: string[] = [];
      try {
        const list = JSON.parse(storage.get(viewedKey) || "[]");
        if (Array.isArray(list))
          stored = list.filter((x) => typeof x === "string");
      } catch {
        // unreadable: start empty
      }
      // A guest who logs in keeps what they just browsed.
      const carried = s.key === null ? s.ids : [];
      return {
        key: viewedKey,
        ids: [...new Set([...carried, ...stored])].slice(0, 12),
      };
    });
  }, [viewedKey]);
  useEffect(() => {
    if (viewedState.key && viewedState.key === viewedKey)
      storage.set(
        viewedState.key,
        JSON.stringify(viewedState.ids.slice(0, 12)),
      );
  }, [viewedKey, viewedState]);
  // Opened in this conversation (Aqua follows up the first time only).
  const seenRef = useRef(new Set<string>());

  // ---------- mobile sheet ----------
  // Dragging the handle: the sheet follows the finger, then snaps to full or
  // peek (a flick decides the direction); dragging it near the bottom, or a firm
  // flick down from peek, closes it. A tap (or Enter/Space) toggles.
  const sheetRef = useRef<HTMLElement>(null);
  const dragRef = useRef<{
    y: number;
    h: number;
    t: number;
    moved: boolean;
  } | null>(null);
  const skipClickRef = useRef(false);
  const [dragH, setDragH] = useState<number | null>(null);
  const onHandleDown = (e: RPointerEvent<HTMLButtonElement>) => {
    const el = sheetRef.current;
    if (!el) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      y: e.clientY,
      h: el.getBoundingClientRect().height,
      t: performance.now(),
      moved: false,
    };
  };
  const onHandleMove = (e: RPointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d) return;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.abs(dy) < 6) return;
    d.moved = true;
    setDragH(Math.min(sheetFullH(), Math.max(80, d.h - dy)));
  };
  // Where a dragged sheet lands: closed, peek or full, from the height it was
  // let go at and how fast it was moving. Shared by the handle and the
  // content drag below.
  // Pulled down far enough (or flicked) it goes away, like a native sheet:
  // it slides shut and the chat is back. A short pull springs back. Peek is
  // the handle's tap; during a payment the sheet can't close, so it peeks.
  const settleSheet = (startH: number, dy: number, ms: number) => {
    setDragH(null);
    const landing = sheetLanding(startH, dy, ms, sheetFullH());
    if (landing === "close") return locked ? setSheet("peek") : closeSheet();
    if (landing === "full") setSheet("full");
    // "stay": not far enough, back to where it was.
  };
  // Slides the sheet down to nothing, then closes the panel.
  const [sheetLeaving, setSheetLeaving] = useState(false);
  const closeSheet = () => {
    if (reducedMotion) return dispatch({ type: "CLOSE" });
    setSheetLeaving(true);
    setTimeout(() => {
      setSheetLeaving(false);
      dispatch({ type: "CLOSE" });
    }, 260);
  };
  const sheetFullH = () =>
    window.innerHeight * 0.88 - (hideComposer ? 0 : composerH + mainPadB);
  const onHandleUp = (e: RPointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    dragRef.current = null;
    if (!d) return;
    skipClickRef.current = true;
    if (!d.moved) return setSheet((s) => (s === "full" ? "peek" : "full"));
    settleSheet(d.h, e.clientY - d.y, performance.now() - d.t);
  };

  // ---------- drag the sheet by its content (not only the handle) ----------
  // Like a native bottom sheet: content scrolled to its top hands a pull-down
  // over to the sheet; collapsed to peek, any vertical drag moves it.
  useSheetContentDrag({
    ref: sheetRef,
    enabled: sheetLayout && open,
    isPeek: () => sheet === "peek",
    fullH: sheetFullH,
    onDrag: setDragH,
    onSettle: settleSheet,
  });
  const [peekFrom, setPeekFrom] = useState<number | null>(null);
  const [composerH, setComposerH] = useState(0);
  const roRef = useRef<ResizeObserver | null>(null);
  const composerEl = useRef<HTMLDivElement | null>(null);
  const composerRef = useCallback((el: HTMLDivElement | null) => {
    composerEl.current = el;
    roRef.current?.disconnect();
    if (!el) return;
    roRef.current = new ResizeObserver(([e]) =>
      setComposerH(Math.round(e.target.getBoundingClientRect().height)),
    );
    roRef.current.observe(el);
  }, []);

  // After closing a sheet: the composer re-mounts, then takes the cursor so
  // the visitor can type straight away.
  const focusComposer = () =>
    setTimeout(
      () =>
        composerEl.current
          ?.querySelector("textarea")
          ?.focus({ preventScroll: true }),
      80,
    );

  // ---------- checkout + payment ----------
  const [draft, setDraft] = useState<CheckoutDraft | null>(null);
  const [quoteState, setQuoteState] = useState<QuoteState>({ status: "idle" });
  const [payment, setPayment] = useState<PaymentInfo>(emptyPayment);

  const prefill = (
    items: CheckoutItem[],
    source: CheckoutDraft["source"],
  ): CheckoutDraft => {
    const u = userData?.user;
    const saved = accountAddress(u);
    const prev = draft;
    return {
      source,
      items,
      name: prev?.name || u?.name || u?.firstName || "",
      // Stored as a number on the account; checkout wants the 10 digits.
      phone:
        prev?.phone ||
        String(u?.phone ?? "")
          .replace(/\D/g, "")
          .slice(-10),
      email: prev?.email || u?.email || "",
      address: prev?.address
        ? toAddress(prev.address)
        : saved
          ? { ...saved }
          : toAddress(null),
      savedAddressId: prev?.savedAddressId ?? saved?._id ?? null,
      slotDay: prev?.slotDay || "",
      slotTime: prev?.slotTime || "",
      coupon: prev?.coupon || chat.offerCode.current || "",
      payMethod: prev?.payMethod || "online",
    };
  };

  // A guest who signs in from checkout keeps what they typed; only empty
  // fields are filled from the account (so the order can go live right away).
  const accountUser = userData?.user;
  // Adjusted during render whenever the token or account changes.
  const [draftAccount, setDraftAccount] = useState({ token, accountUser });
  if (
    draftAccount.token !== token ||
    draftAccount.accountUser !== accountUser
  ) {
    setDraftAccount({ token, accountUser });
    if (token && accountUser) {
      const saved = accountAddress(accountUser);
      setDraft((d) => {
        if (!d) return d;
        const blankAddress = !hasAddress(d.address);
        return {
          ...d,
          name:
            d.name ||
            accountUser.name ||
            [accountUser.firstName, accountUser.lastName]
              .filter(Boolean)
              .join(" "),
          phone:
            d.phone ||
            String(accountUser.phone ?? "")
              .replace(/\D/g, "")
              .slice(-10),
          email: d.email || accountUser.email || "",
          ...(blankAddress && saved
            ? { address: { ...saved }, savedAddressId: saved._id ?? null }
            : {}),
        };
      });
    }
  }

  // ---------- actions ----------
  const view = (id: string) => {
    const p = byId.get(id);
    if (!p || !canDispatch(flowRef.current, "VIEW"))
      return dispatch({ type: "VIEW", productId: id });
    const first = !seenRef.current.has(id);
    dispatch({ type: "VIEW", productId: id });
    setSheet("full");
    setDockOpen(false);
    setViewed((v) => [id, ...v.filter((x) => x !== id)].slice(0, 12));
    if (first) {
      seenRef.current.add(id);
      if (chat.messages.length)
        setTimeout(() => chat.onFirstView(p), reducedMotion ? 0 : 520);
    }
    chat.cheer(1200);
  };

  const buy = () => {
    if (flow.productId) buyProduct(flow.productId);
  };

  // Checkout for one product (the product panel, or straight from the comparison).
  const buyProduct = (id: string) => {
    const p = byId.get(id);
    if (!p || !p.inStock) return;
    const sel = getSel(p.id);
    const item: CheckoutItem = {
      id: p.id,
      qty: sel.qty,
      variant: sel.variant,
      variantLabel: p.variants?.[sel.variant],
      title: p.title,
      price: p.price,
      photo: p.photos[0],
    };
    setDraft(prefill([item], "buy"));
    void refreshAccount();
    setQuoteState({ status: "idle" });
    dispatch({ type: "BUY", productId: p.id });
  };

  const viewCompared = (id: string) => {
    setComparedOrigin(id);
    setShopOrigin(null);
    view(id);
  };
  const buyCompared = (id: string) => {
    setComparedOrigin(id);
    buyProduct(id);
  };

  // ---------- shop artifact (panel state "shop") ----------
  // The navbar's Shop opens the loaded catalogue in the panel, not /shop.
  // A product opened from it gets "Back to shop".
  const [shopOrigin, setShopOrigin] = useState<string | null>(null);
  const [shopUi, setShopUi] = useState<ShopUi>(EMPTY_SHOP_UI);
  const openCatalogue = () => {
    if (!canDispatch(flowRef.current, "SHOP")) return;
    setShopOrigin(null);
    setDockOpen(false);
    setShop(null);
    setSheet("full");
    dispatch({ type: "SHOP" });
  };
  const viewFromShop = (id: string) => {
    setShopOrigin(id);
    setComparedOrigin(null);
    view(id);
  };
  const buyFromShop = (id: string) => {
    setShopOrigin(id);
    setComparedOrigin(null);
    buyProduct(id);
  };

  const checkoutCart = () => {
    const items: CheckoutItem[] = cart
      .filter((c) => byId.get(c._id)?.inStock !== false)
      .map((c) => {
        const p = byId.get(c._id);
        return {
          id: c._id,
          qty: c.quantity || 1,
          variant: 0,
          title: p?.title || c.title || "Product",
          price: p?.price ?? storePrice(c),
          photo: p?.photos[0] || storePhoto(c),
        };
      });
    if (!items.length) return showToast("Your cart is empty");
    setDraft(prefill(items, "cart"));
    void refreshAccount();
    setQuoteState({ status: "idle" });
    setShop(null);
    setSheet("full");
    dispatch({ type: "CHECKOUT_CART", productId: items[0].id });
  };

  // A cart checkout and the shop are tabs of one panel: quantity changes and
  // removals made in checkout go back to the cart, so switching to Shop and
  // back to Checkout shows the same items.
  const cartDraftRef = useRef<CheckoutDraft | null>(null);
  useEffect(() => {
    const live = flow.state === "checkout" && draft?.source === "cart";
    const prev = cartDraftRef.current;
    cartDraftRef.current = live ? draft : null;
    if (!live || !prev || prev === draft) return;
    const now = new Map(draft.items.map((i) => [i.id, i.qty]));
    for (const it of prev.items) {
      const qty = now.get(it.id);
      if (qty === undefined)
        store({ type: "REMOVE_FROM_CART", payload: it.id });
      else if (qty !== it.qty)
        store({
          type: "UPDATE_QUANTITY",
          payload: { productId: it.id, quantity: qty },
        });
    }
    // Only the draft's own edits are mirrored; `store` is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, flow.state]);

  const addToCart = (id: string, qty = 1) => {
    const p = byId.get(id);
    if (!p) return;
    if (!p.inStock) return showToast(`${p.title} is ${p.stock.toLowerCase()}`);
    const existing = cart.find((c) => c._id === id);
    if (existing)
      store({
        type: "UPDATE_QUANTITY",
        payload: {
          productId: id,
          quantity: Math.min(10, (existing.quantity || 1) + qty),
        },
      });
    else store({ type: "ADD_TO_CART", payload: toStoreItem(p, qty) });
    showToast("Added to cart");
    chat.cheer(1300);
  };

  const toggleFav = (id: string) => {
    const on = favs.some((f) => f._id === id);
    const p = byId.get(id);
    if (on) store({ type: "REMOVE_FROM_FAV", payload: id });
    else if (p) store({ type: "ADD_TO_FAV", payload: toStoreItem(p) });
    showToast(on ? "Removed from favourites" : "Saved to favourites");
    if (!on) chat.cheer(1100);
  };

  // `tagged`: the product a question is about when it comes from a tagged
  // reply's chip; otherwise the product open in the panel, if any.
  // ---------- compare: needs two picked products ----------
  // The Compare buttons (reply chips, the tray) check the picks first: with
  // fewer than two nothing is sent (no chat bubbles, no AI tokens); the cards'
  // compare buttons pulse to show where to pick.
  const [compareHint, setCompareHint] = useState(false);
  const compareHintT = useRef<ReturnType<typeof setTimeout>>(undefined);
  const needsComparePicks = (text: string) =>
    isCompareAction(text) && compare.length < 2;
  const hintComparePicks = () => {
    // Asked to compare with too few picks: offer the products this chat has
    // shown to pick from (the drawer, already open, just keeps the hint).
    const fromChat = chatProducts(chat.messages, products);
    if (!answerProducts && fromChat.length >= 2) {
      setAnswerMode("compare");
      setAnswerProducts(fromChat);
      showToast(
        compare.length === 1
          ? "Pick one more to compare"
          : "Pick 2 or more products to compare",
      );
      return;
    }
    showToast(
      compare.length === 1
        ? "Select one more product to compare"
        : "Select at least 2 products to compare: tap ⇄ on the cards",
    );
    clearTimeout(compareHintT.current);
    setCompareHint(true);
    compareHintT.current = setTimeout(() => setCompareHint(false), 2600);
  };

  const sendMessage = (text: string, tagged?: string | null) => {
    if (needsComparePicks(text)) {
      hintComparePicks();
      return false;
    }
    // These products were compared before (here or in a past chat): reopen
    // that comparison. Nothing is posted and nothing is asked.
    if (isCompareAction(text)) {
      const earlier = chat.findComparison(compare);
      if (earlier) {
        openComparison(earlier.messageId, compare);
        clearCompare();
        showToast(
          earlier.chatId
            ? `Opened your comparison from "${earlier.chatTitle}"`
            : "You compared these earlier: opened it again",
        );
        return true;
      }
    }
    const productId =
      tagged ||
      (open && flow.productId && flow.state === "product"
        ? flow.productId
        : null);
    const ok = chat.send(text, productId);
    if (!ok) return false;
    if (flowRef.current.state === "welcome") dispatch({ type: "SEND" });
    if (sheetLayout && open) setPeekFrom(chat.messages.length);
    return true;
  };

  // "Compare all" under an answer's products: picks them all, then compares
  // (the chat reads the picks straight away, so the ref is set first).
  const compareAll = (ids: string[]) => {
    const picks = ids.filter((id) => byId.has(id)).slice(0, 4);
    if (picks.length < 2) return;
    const earlier = chat.findComparison(picks);
    if (earlier) {
      openComparison(earlier.messageId, picks);
      clearCompare();
      showToast(
        earlier.chatId
          ? `Opened your comparison from "${earlier.chatTitle}"`
          : "You compared these earlier: opened it again",
      );
      return;
    }
    compareRef.current = picks;
    setCompare(picks);
    if (chat.send("Compare these", null) && flowRef.current.state === "welcome")
      dispatch({ type: "SEND" });
  };

  const newChat = () => {
    if (isPaymentLocked(flowRef.current)) return;
    chat.clear();
    seenRef.current = new Set();
    setCompare([]);
    setSelections({});
    setPeekFrom(null);
    setDockOpen(false);
    dispatch({ type: "RESET" });
    greet();
  };

  const onLogo = () => {
    if (isPaymentLocked(flowRef.current)) return;
    dispatch({ type: "RESET" });
    greet();
  };

  const restoreChat = (id: string) => {
    if (isPaymentLocked(flowRef.current)) return;
    chat.restore(id);
    seenRef.current = new Set();
    setDockOpen(false);
    // A restored conversation is a sent conversation: move off the welcome screen.
    if (flowRef.current.state === "welcome") dispatch({ type: "SEND" });
  };

  const openSavedChat = async (id: string) => {
    if (isPaymentLocked(flowRef.current)) return;
    setDockOpen(false);
    if (!(await chat.openSaved(id)))
      return showToast("Couldn't open that chat. Try again.");
    seenRef.current = new Set();
    setCompare([]);
    if (flowRef.current.state === "welcome") dispatch({ type: "SEND" });
  };

  // Checkout's address book: add, edit or delete a saved address (the same
  // update the profile dialog makes). Resolves with the stored list.
  type AddressChange = Parameters<typeof editAddresses>[2];
  const changeCheckoutAddresses = async (
    change: AddressChange | ((list: Address[]) => AddressChange),
    done: string,
  ): Promise<Address[]> => {
    const u = userData?.user as ProfileUser | undefined;
    if (!u?._id || !token) throw new Error("Sign in to save addresses.");
    const list = toAddresses(u.addresses);
    const next = editAddresses(
      list,
      u.selectedAddress,
      typeof change === "function" ? change(list) : change,
    );
    try {
      const res = await (
        UserServiceOperations as unknown as {
          UserUpdateDetails: (
            id: string,
            data: { newDetails: Record<string, unknown> },
            token: string,
          ) => Promise<{ data?: Partial<ProfileUser> }>;
        }
      ).UserUpdateDetails(
        u._id,
        {
          newDetails: {
            addresses: next.addresses,
            selectedAddress: next.selectedAddress,
          },
        },
        token,
      );
      const addresses = Array.isArray(res?.data?.addresses)
        ? toAddresses(res.data.addresses)
        : next.addresses;
      store({
        type: "UPDATE_USER_DETAILS",
        payload: {
          addresses,
          selectedAddress: res?.data?.selectedAddress
            ? toAddress(res.data.selectedAddress)
            : next.selectedAddress,
        },
      });
      showToast(done);
      return addresses;
    } catch (e) {
      const err = e as { authError?: boolean };
      throw new Error(
        err?.authError
          ? "Your session expired, so it couldn't be saved."
          : "Couldn't save the address just now.",
      );
    }
  };
  // "Add a new address": saved, then used for the order (the stored copy).
  const saveCheckoutAddress = async (
    address: Address,
    makeDefault?: boolean,
  ): Promise<Address> => {
    const addresses = await changeCheckoutAddresses(
      (list) => ({
        kind: "save",
        index: null,
        address,
        makeDefault: Boolean(makeDefault) || list.length === 0,
      }),
      "Address saved to your account",
    );
    return addresses.find((a) => sameAddress(a, address)) || address;
  };
  const editCheckoutAddress = async (
    index: number,
    address: Address,
    makeDefault?: boolean,
  ): Promise<Address> => {
    const addresses = await changeCheckoutAddresses(
      { kind: "save", index, address, makeDefault },
      "Address updated",
    );
    return addresses[index] || address;
  };
  const removeCheckoutAddress = (index: number) =>
    changeCheckoutAddresses({ kind: "remove", index }, "Address deleted");
  // The "Default" switch on a saved address.
  const makeDefaultCheckoutAddress = (index: number) =>
    changeCheckoutAddresses(
      { kind: "default", index },
      "Default address updated",
    );

  // Shipping address in the shape POST /payments requires (state is mandatory there).
  const paymentAddress = (d: CheckoutDraft) => {
    const a = toAddress(d.address);
    return {
      name: String(d.name ?? "").trim(),
      phone: d.phone,
      street: a.street.trim(),
      city: a.city.trim(),
      state: a.state.trim(),
      postalCode: a.postalCode.trim(),
    };
  };

  // Click handler for Pay / Retry. The live path pays the server-side checkout
  // session from the quote (POST /payments); PhonePe's popup opens synchronously
  // inside startCheckoutPayment, before any await, so it isn't blocked.
  // `method` switches how to pay on a retry (e.g. cash on delivery after a
  // failed PhonePe payment); the checkout form keeps the choice.
  const pay = (kind: "PAY" | "RETRY", method?: PayMethod) => {
    if (!draft || !canDispatch(flowRef.current, kind)) return;
    if (!commerceLive) {
      setPayment({ ...emptyPayment, live: false });
      dispatch({ type: kind });
      return;
    }
    if (quoteState.status !== "ready" || quoteState.demo) return;
    const d = method ? { ...draft, payMethod: method } : draft;
    if (method) setDraft(d);
    const address = paymentAddress(d);
    if (d.payMethod === "cod") return placeCod(kind, d, address);
    // A session is consumed once a payment is created, so a retry quotes again.
    let sessionId = kind === "PAY" ? quoteSessionId(quoteState.data) : null;
    const key = nanoid();
    const started = startCheckoutPayment(
      async () => {
        if (!sessionId) {
          const fresh = await quote(d.items, d.coupon, token);
          setQuoteState({ status: "ready", demo: false, data: fresh });
          sessionId = quoteSessionId(fresh);
        }
        if (!sessionId)
          throw new CheckoutPaymentError(
            "Couldn't price this order. Please try again.",
          );
        return {
          checkoutSessionId: sessionId,
          shippingAddress: address,
          billingAddress: address,
          installation: { day: d.slotDay, slot: d.slotTime },
        };
      },
      token,
      key,
    );
    dispatch({ type: kind });
    // The PhonePe window is known at once (null when the browser blocked it).
    setPayment({ ...emptyPayment, live: true, key, popup: started.popup });
    started.then(
      ({ attemptId, orderId, url, popup }) => {
        setPayment((p) =>
          p.key === key
            ? { ...p, attemptId, orderId, url, popup, serverStatus: "pending" }
            : p,
        );
        // POST /payments already created the order: show its number while paying.
        findOrder(orderId, userData?.user?._id, token).then((order) => {
          const orderNumber = order?.orderId ? String(order.orderId) : null;
          if (orderNumber)
            setPayment((p) => (p.key === key ? { ...p, orderNumber } : p));
        });
      },
      (e: CheckoutPaymentError) => {
        const reason = e?.sessionExpired
          ? "Your checkout timed out, so the price needs to be checked again. Press Retry to continue."
          : e?.message || "Couldn't start PhonePe.";
        setPayment((p) => (p.key === key ? { ...p, reason } : p));
        dispatch({ type: "FAILED" });
      },
    );
  };

  // Cash on delivery: no gateway or popup. The server creates the order from
  // the quoted checkout session; "confirmed" is reached only once it has.
  const placeCod = (
    kind: "PAY" | "RETRY",
    d: CheckoutDraft,
    address: ReturnType<typeof paymentAddress>,
  ) => {
    if (quoteState.status !== "ready" || quoteState.demo) return;
    const key = nanoid();
    const requote = async () => {
      const fresh = await quote(d.items, d.coupon, token);
      setQuoteState({ status: "ready", demo: false, data: fresh });
      return quoteSessionId(fresh);
    };
    const quoted = kind === "PAY" ? quoteSessionId(quoteState.data) : null;
    dispatch({ type: kind });
    setPayment({ ...emptyPayment, live: true, method: "cod", key });
    (async () => {
      const sessionId = quoted || (await requote());
      if (!sessionId)
        throw new Error("Couldn't price this order. Please try again.");
      return placeCodOrder(
        {
          checkoutSessionId: sessionId,
          shippingAddress: address,
          billingAddress: address,
          installation: { day: d.slotDay, slot: d.slotTime },
        },
        token,
        requote,
      );
    })().then(
      (order) => {
        setPayment((p) =>
          p.key !== key
            ? p
            : {
                ...p,
                orderId: order?.orderId ? String(order.orderId) : null,
                serverOrder: {
                  ...order,
                  shippingAddress: order?.shippingAddress || address,
                  installation: { day: d.slotDay, slot: d.slotTime },
                },
              },
        );
        dispatch({ type: "VERIFIED" });
        d.items.forEach((i) =>
          store({ type: "REMOVE_FROM_CART", payload: i.id }),
        );
        const due = Number(order?.totalAmount);
        chat.post(
          `Your order is placed${due ? `. Pay ${INR(due)} when it's delivered` : ", to be paid on delivery"}. We'll call to confirm the installation slot. Ask me anything about it meanwhile.`,
        );
      },
      (e: Error) => {
        setPayment((p) =>
          p.key === key
            ? { ...p, reason: e?.message || "Couldn't place the order." }
            : p,
        );
        dispatch({ type: "FAILED" });
      },
    );
  };

  // Only called with a payment-status response that reported "paid".
  const onVerified = (attempt: ServerOrder | null) => {
    const ids = { orderId: payment.orderId, userId: userData?.user?._id };
    setPayment((p) => ({
      ...p,
      serverOrder: {
        ...(attempt || {}),
        totalAmount: attempt?.amount,
        shippingAddress: draft ? paymentAddress(draft) : undefined,
        installation: draft
          ? { day: draft.slotDay, slot: draft.slotTime }
          : undefined,
      },
    }));
    // Fetch the created order for its order number and items (best effort).
    findOrder(ids.orderId, ids.userId, token).then((order) => {
      if (order)
        setPayment((p) => ({
          ...p,
          serverOrder: { ...p.serverOrder, ...order },
        }));
    });
    dispatch({ type: "VERIFIED" });
    draft?.items.forEach((i) =>
      store({ type: "REMOVE_FROM_CART", payload: i.id }),
    );
    chat.post(
      "Payment verified by Aquakart and your order is confirmed. Ask me anything about installation.",
    );
  };

  // `unconfirmed`: we stopped waiting, not a "failed" from the server.
  const onFailed = (reason: string, unconfirmed = false) => {
    setPayment((p) => ({ ...p, reason, unconfirmed }));
    dispatch({ type: "FAILED" });
  };

  // Every status answer while waiting (the status card shows it).
  const onPaymentCheck = (status: PaymentInfo["serverStatus"]) =>
    setPayment((p) => ({ ...p, serverStatus: status, checkedAt: Date.now() }));

  // "Check status again" on the failed / not-confirmed screen: one more
  // GET /payments/:id. A late "paid" still confirms the order.
  const [rechecking, setRechecking] = useState(false);
  const recheckPayment = async () => {
    const attemptId = payment.attemptId;
    if (!attemptId || rechecking) return;
    setRechecking(true);
    try {
      const r = await checkoutPaymentStatus(attemptId, token);
      onPaymentCheck(r.status);
      if (r.status === "paid") return onVerified(r.order);
      if (r.status === "failed")
        setPayment((p) => ({
          ...p,
          unconfirmed: false,
          reason:
            "PhonePe reported the payment as not completed. If money was debited, it is refunded by your bank.",
        }));
      else showToast("Still pending with PhonePe. Check again in a minute.");
    } catch (e) {
      showToast((e as Error)?.message || "Couldn't check the payment.");
    } finally {
      setRechecking(false);
    }
  };

  const onDemoPreview = () => {
    setPayment({
      ...emptyPayment,
      live: false,
      demoId: "DEMO-" + nanoid(4).toUpperCase(),
    });
    dispatch({ type: "DEMO_PREVIEW" });
    chat.post(
      "That was a demo walkthrough, so no payment was taken and no order was placed. On the live site this screen only appears after our server verifies your PhonePe payment.",
    );
  };

  // ---------- divider ----------
  const mainRef = useRef<HTMLElement>(null);
  const onDividerDown = (e: RPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
  };
  const onDividerMove = (e: RPointerEvent<HTMLDivElement>) => {
    if (!dragging || !mainRef.current) return;
    const r = mainRef.current.getBoundingClientRect();
    setSplit(clampSplit(((e.clientX - r.left - 12) / (r.width - 24)) * 100));
  };
  const onDividerUp = () => {
    if (!dragging) return;
    setDragging(false);
    storage.set(SPLIT_KEY, String(Math.round(split)));
  };

  // ---------- purchases: invoices on the signed-in account (history dock, profile) ----------
  // Loaded on sign-in, refreshed whenever the dock or profile opens and after an order is
  // confirmed (so a new invoice shows up). The list stays on screen while it refreshes.
  const [purchases, setPurchases] = useState<Purchase[] | null>(null);
  const orderConfirmed = flow.state === "confirmed";
  const profileOpen = profileTab !== null;
  // Signed out: no purchases (adjusted during render).
  if (!token && purchases !== null) setPurchases(null);
  useEffect(() => {
    if (!token) return;
    let alive = true;
    getMyInvoices(token)
      .then((list: Purchase[]) => alive && setPurchases(list))
      .catch(() => alive && setPurchases((prev) => prev ?? []));
    return () => {
      alive = false;
    };
  }, [token, dockOpen, orderConfirmed, profileOpen]);

  // ---------- active coupons: the dock points each viewed product at the best one ----------
  const [coupons, setCoupons] = useState<ActiveCoupon[]>([]);
  useEffect(() => {
    const ctl = new AbortController();
    getActiveCoupons(ctl.signal)
      .then(setCoupons)
      .catch(() => {});
    return () => ctl.abort();
  }, []);
  const applyCoupon = (code: string) => {
    // Pre-fills the next checkout; also copied so it can be pasted elsewhere.
    const offerCodeRef = chat.offerCode;
    offerCodeRef.current = code;
    setDraft((d) => (d ? { ...d, coupon: code } : d));
    void navigator.clipboard?.writeText(code).catch(() => {});
    showToast(`${code} will be applied at checkout`);
  };

  // ---------- AI tour: once, on a first visit's start screen; replay from the dock ----------
  const [tourOpen, setTourOpen] = useState(false);

  // Phones and tablets: drag in from the left edge for the sidebar (and push
  // it away again). Not over a dialog, the tour, or a payment in progress.
  const dockDrag = useEdgeSwipe({
    enabled:
      (isTouch || isMobile) &&
      !locked &&
      !profileOpen &&
      !answerProducts &&
      !tourOpen,
    open: dockOpen,
    onOpen: () => {
      setShop(null);
      setDockOpen(true);
    },
    onClose: () => setDockOpen(false),
  });
  const welcomeIdle = flow.state === "welcome" && !chat.messages.length;
  useEffect(() => {
    if (!welcomeIdle || storage.get(TOUR_KEY)) return;
    const t = setTimeout(() => setTourOpen(true), 1200);
    return () => clearTimeout(t);
  }, [welcomeIdle]);
  const closeTour = useCallback(
    (finished: boolean) => {
      setTourOpen(false);
      storage.set(TOUR_KEY, finished ? "done" : "skipped");
      // setTourOpen is stable; listed because the compiler infers it as a dependency.
    },
    [setTourOpen],
  );

  // ---------- droplet mood: derived, never stored ----------
  const mood: Mood =
    flow.state === "confirmed"
      ? "success"
      : flow.state === "payment_failed"
        ? "error"
        : flow.state === "payment_pending" || chat.status === "thinking"
          ? "thinking"
          : chat.status === "streaming"
            ? "speaking"
            : chat.happy
              ? "happy"
              : focused
                ? "listening"
                : flow.state === "welcome" && greeting
                  ? "greeting"
                  : "idle";

  const statusText =
    flow.state === "payment_pending"
      ? payment.method === "cod"
        ? "Placing your order…"
        : "Waiting for PhonePe…"
      : chat.status === "thinking"
        ? "Looking through the catalogue…"
        : chat.status === "streaming"
          ? "Replying…"
          : focused
            ? "Listening…"
            : `${chat.aiMode === "offline" ? "AI offline · basic answers" : "Online"} · ${
                catalogue.live ? "live catalogue" : "demo catalogue"
              }`;

  // Mobile preview strip: Aqua's latest reply after a send while the sheet is open.
  const lastMsg = chat.messages[chat.messages.length - 1];
  const peekText =
    sheetLayout &&
    open &&
    peekFrom !== null &&
    chat.messages.length > peekFrom + 1 &&
    lastMsg?.role === "aqua" &&
    lastMsg.done
      ? lastMsg.text
      : "";

  const selectedProduct = flow.productId
    ? byId.get(flow.productId) || null
    : null;
  // Phones/tablets: no chat input while paying, or while a product sheet is
  // fully open (the visitor is looking at the product, not chatting). Tucking
  // the sheet down to peek, Back to chat or × brings the composer back.
  const hideComposer = sheetLayout && (locked || (open && sheet === "full"));
  // Desktop with a mouse, once a chat is under way: two bento boxes, the chat
  // (left, with its input; it can pop out into a draggable window) and the
  // artifact (right: the products it suggests, or the product / comparison
  // open). The sidebar stays closed until asked for.
  const bento =
    !sheetLayout && !isMobile && !isTouch && chat.messages.length > 0;
  const floatChat = bento && chatDetached;
  // The right box: the workspace panel, a blog post, or the products in
  // split view.
  const side = open || bento || !!blog;
  // A blog clicked anywhere (the reads under a slow answer, the reads bar, the
  // sidebar) opens here when there's an artifact box, i.e. not on phones, and
  // not while paying. Telling the caller (preventDefault) stops it opening the
  // post in place too.
  const blogTarget = !sheetLayout && !locked;
  useEffect(() => {
    if (!blogTarget) return;
    const onOpenBlog = (e: Event) => {
      const read = (e as CustomEvent<BlogRead>).detail;
      if (!read) return;
      e.preventDefault();
      setDockOpen(false);
      if (open) dispatch({ type: "CLOSE" });
      setBlog(read);
      void loadAllReads(BlogServiceOperations.AllBlogs).then(setAllReads);
    };
    window.addEventListener(OPEN_BLOG, onOpenBlog);
    return () => window.removeEventListener(OPEN_BLOG, onOpenBlog);
  }, [blogTarget, open, dispatch]);
  const lastAqua = [...chat.messages].reverse().find((m) => m.role === "aqua");
  const mainPadB = isMobile ? 8 : 12;

  // Cart and favourites as list rows, with their actions: shared by the shop
  // sheet and the profile dialog's Cart / Favourites tabs.
  const shopShared = {
    cart: cart.map((c) => ({
      id: c._id,
      title: byId.get(c._id)?.title || c.title || "Product",
      price: byId.get(c._id)?.price ?? storePrice(c),
      photo: byId.get(c._id)?.photos[0] || storePhoto(c),
      qty: c.quantity || 1,
      product: byId.get(c._id),
    })),
    favs: favs.map((f) => ({
      id: f._id,
      title: byId.get(f._id)?.title || f.title || "Product",
      price: byId.get(f._id)?.price ?? storePrice(f),
      photo: byId.get(f._id)?.photos[0] || storePhoto(f),
      qty: 1,
      product: byId.get(f._id),
    })),
    canCheckout: canDispatch(flow, "CHECKOUT_CART"),
    canView: canDispatch(flow, "VIEW") && !locked,
    onQty: (id: string, qty: number) =>
      store({
        type: "UPDATE_QUANTITY",
        payload: { productId: id, quantity: Math.max(1, Math.min(10, qty)) },
      }),
    onRemoveCart: (id: string) =>
      store({ type: "REMOVE_FROM_CART", payload: id }),
    onRemoveFav: (id: string) =>
      store({ type: "REMOVE_FROM_FAV", payload: id }),
    onAddToCart: (id: string) => addToCart(id),
  };
  // The shop's cart bar: what's in the cart, and which of it can be bought.
  const shopCartItems = cart.map((c) => {
    const p = byId.get(c._id);
    return {
      id: c._id,
      title: p?.title || c.title || "Product",
      photo: p?.photos[0] || storePhoto(c),
      qty: c.quantity || 1,
      price: p?.price ?? storePrice(c),
      inStock: p?.inStock !== false,
    };
  });

  const panel = open ? (
    <WorkspacePanel
      flow={flow}
      dispatch={dispatch}
      product={selectedProduct}
      selection={getSel(flow.productId)}
      onSelection={(patch) => flow.productId && setSel(flow.productId, patch)}
      reason={flow.productId ? chat.reasons[flow.productId] : undefined}
      isFav={!!flow.productId && favs.some((f) => f._id === flow.productId)}
      inCart={!!flow.productId && cart.some((c) => c._id === flow.productId)}
      inCompare={!!flow.productId && compare.includes(flow.productId)}
      onAddToCart={(id, qty) => addToCart(id, qty)}
      onToggleFav={toggleFav}
      onToggleCompare={toggleCompare}
      onBuy={buy}
      compared={(comparison?.ids || [])
        .map((id) => byId.get(id))
        .filter((p): p is Product => !!p)}
      fromComparison={
        !!comparison && !!flow.productId && comparedOrigin === flow.productId
      }
      onViewCompared={viewCompared}
      onBuyCompared={buyCompared}
      shop={{
        products,
        loading: catalogue.loading,
        favs: favs.map((f) => f._id),
        cart: cart.map((c) => c._id),
        canView: canDispatch(flow, "VIEW") && !locked,
        onView: viewFromShop,
        onBuy: buyFromShop,
        onAddToCart: (id) => addToCart(id),
        onToggleFav: toggleFav,
        ui: shopUi,
        onUi: (patch) => setShopUi((u) => ({ ...u, ...patch })),
        // Category-wise comparison, opened as the comparison artifact.
        onCompare: (ids) => openComparison(SHOP_COMPARISON, ids),
        cartItems: shopCartItems,
        canCheckout: shopShared.canCheckout,
        onCheckout: checkoutCart,
      }}
      cartCount={cart.length}
      onShopTab={openCatalogue}
      onCheckoutTab={checkoutCart}
      compareFromShop={comparison?.messageId === SHOP_COMPARISON}
      chatBusy={chat.status !== "idle"}
      fromShop={!!flow.productId && shopOrigin === flow.productId}
      onAsk={(text) => {
        // A question from the product or shop sheet: on phones the sheet
        // covers the chat, so it slides away and the answer shows there.
        const from = flowRef.current.state;
        if (!sendMessage(text)) return;
        if (sheetLayout && (from === "product" || from === "shop")) {
          setPeekFrom(null);
          closeSheet();
        }
      }}
      onChat={sheetLayout ? focusComposer : undefined}
      draft={draft}
      setDraft={setDraft}
      savedAddresses={toAddresses(userData?.user?.addresses)}
      defaultAddress={
        userData?.user?.selectedAddress
          ? toAddress(userData.user.selectedAddress)
          : null
      }
      onSaveAddress={saveCheckoutAddress}
      onEditAddress={editCheckoutAddress}
      onRemoveAddress={removeCheckoutAddress}
      onMakeDefaultAddress={makeDefaultCheckoutAddress}
      coupons={coupons}
      categoryOf={(id) => {
        const p = byId.get(id);
        return p ? categoryId(p) : "";
      }}
      quoteState={quoteState}
      setQuoteState={setQuoteState}
      commerceLive={commerceLive}
      catalogueLive={catalogue.live}
      signedIn={!!token}
      token={token}
      onPay={() => pay("PAY")}
      onSignIn={auth.signIn}
      emailAuth={auth}
      authBusy={auth.busy}
      onRetry={() => pay("RETRY")}
      onRetryWith={(method) => pay("RETRY", method)}
      onRecheck={recheckPayment}
      rechecking={rechecking}
      onPaymentCheck={onPaymentCheck}
      payment={payment}
      onVerified={onVerified}
      onFailed={onFailed}
      onDemoPreview={onDemoPreview}
      onNewChat={newChat}
      onViewOrders={token ? () => openProfile("orders") : undefined}
      mood={mood}
      dark={theme === "dark"}
      isMobile={isMobile}
    />
  ) : null;

  return (
    <div
      className="aq-root"
      data-aq-mode={theme}
      data-aq-theme={dayTheme}
      data-flow={flow.state}
    >
      <ThemeLayer />
      <AquaHeader
        flow={flow}
        mood={mood}
        dark={theme === "dark"}
        statusText={statusText}
        chatTitle={chat.title}
        catalogueLabel={
          catalogue.loading
            ? "Loading catalogue…"
            : catalogue.live
              ? ""
              : "Demo catalogue"
        }
        isMobile={isMobile}
        locked={locked}
        cartCount={cart.length}
        favCount={favs.length}
        historyCount={
          viewed.length + chat.sessions.length + chat.savedChats.length
        }
        dockOpen={dockOpen}
        onToggleDock={() => setDockOpen((v) => !v)}
        onLogo={onLogo}
        onToggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
        onOpenShop={(tab) => setShop((s) => (s === tab ? null : tab))}
        onOpenCatalogue={openCatalogue}
        shopOpen={flow.state === "shop"}
        onNewChat={newChat}
        userName={userName}
        authBusy={auth.busy}
        onSignIn={auth.signIn}
        onOpenProfile={() => openProfile()}
        thinking={showThinking}
        onToggleThinking={chat.aiMode === "live" ? toggleThinking : undefined}
      />

      <main
        ref={mainRef}
        style={{
          flex: 1,
          display: "flex",
          minHeight: 0,
          position: "relative",
          zIndex: 21,
          padding: `0 12px ${mainPadB}px`,
        }}
      >
        <section
          aria-label="Conversation"
          className={bento && !floatChat ? "aq-glass aq-bento-chat" : undefined}
          style={{
            flex: floatChat ? "0 0 0" : "1 1 0",
            minWidth: 0,
            display: "flex",
            flexDirection: "column",
            position: "relative",
          }}
        >
          <ChatWindow
            floating={floatChat}
            detachable={bento}
            onDetach={detachChat}
            title={chat.title || "Chat with Aqua"}
            activity={lastAqua?.done ? lastAqua.id : undefined}
          >
            <Conversation
              productsAside={bento}
              flow={flow}
              dispatch={dispatch}
              chat={chat}
              products={byId}
              mood={mood}
              dark={theme === "dark"}
              userName={userName}
              isMobile={isMobile || bento}
              homeHardness={homeHardness}
              panelOpen={open}
              selectedProduct={selectedProduct}
              favIds={favs.map((f) => f._id)}
              cartIds={cart.map((c) => c._id)}
              compare={compare}
              compareHint={compareHint}
              onOpen={view}
              onToggleFav={toggleFav}
              onToggleCompare={toggleCompare}
              onClearCompare={clearCompare}
              onOpenComparison={openComparison}
              openComparison={comparison?.messageId ?? null}
              onAddToCart={(id) => addToCart(id)}
              onBuy={buy}
              onSend={sendMessage}
              onCompareAll={compareAll}
              onViewProducts={(ids) => {
                setAnswerMode("answer");
                setDockOpen(false);
                setShop(null);
                setAnswerProducts(ids);
              }}
              onSignIn={auth.signIn}
              signingIn={auth.busy}
              signInError={auth.error}
              onFocusChange={setFocused}
              hideComposer={hideComposer}
              composerRef={composerRef}
              peekText={peekText}
              onPeekOpen={() => {
                setSheet("peek");
                setPeekFrom(null);
              }}
              onPeekDismiss={() => setPeekFrom(null)}
            />
          </ChatWindow>
        </section>

        {!sheetLayout && side && !floatChat && (
          <div
            className="aq-divider"
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize panels"
            aria-valuemin={aquaConfig.splitMin}
            aria-valuemax={aquaConfig.splitMax}
            aria-valuenow={Math.round(split)}
            tabIndex={0}
            data-dragging={dragging}
            onPointerDown={onDividerDown}
            onPointerMove={onDividerMove}
            onPointerUp={onDividerUp}
            onPointerCancel={onDividerUp}
            onDoubleClick={() => {
              setSplit(aquaConfig.splitDefault);
              storage.set(SPLIT_KEY, String(aquaConfig.splitDefault));
            }}
            onKeyDown={(e) => {
              const d =
                e.key === "ArrowLeft" ? -2 : e.key === "ArrowRight" ? 2 : 0;
              if (!d) return;
              e.preventDefault();
              const next = clampSplit(split + d);
              setSplit(next);
              storage.set(SPLIT_KEY, String(Math.round(next)));
            }}
          >
            <span />
          </div>
        )}

        {!sheetLayout && (
          <aside
            aria-label="Workspace"
            aria-hidden={!side}
            className={side ? "aq-glass aq-bento-side" : undefined}
            style={{
              // Pixel floors on both sides: on an iPad in portrait 40/60 would squeeze
              // the panel under its 340px content and clip it. With the chat
              // popped out, the artifact takes the whole width.
              width: floatChat
                ? "100%"
                : side
                  ? `clamp(360px, ${100 - split}%, calc(100% - 320px))`
                  : 0,
              opacity: side ? 1 : 0,
              flexShrink: 0,
              overflow: "hidden",
              borderRadius: 28,
              position: "relative",
              transition: dragging
                ? "none"
                : "width 320ms ease, opacity 220ms ease",
            }}
          >
            {panel ||
              (blog ? (
                <BlogArtifact
                  read={blog}
                  allReads={allReads}
                  products={[...byId.values()]}
                  renderProduct={(v, i) => (
                    <ProductCard
                      key={v.id}
                      product={v}
                      delay={i * 0.05}
                      compact
                      selected={false}
                      isFav={favs.some((f) => f._id === v.id)}
                      inCart={cart.some((c) => c._id === v.id)}
                      inCompare={compare.includes(v.id)}
                      hintCompare={!!compareHint}
                      onOpen={view}
                      onToggleFav={toggleFav}
                      onToggleCompare={toggleCompare}
                      onAddToCart={(id) => addToCart(id)}
                    />
                  )}
                  onOpenRead={setBlog}
                  onOpenProduct={view}
                  onAddToCart={(id) => addToCart(id)}
                  cartIds={cart.map((c) => c._id)}
                  onAsk={(text) => void sendMessage(text)}
                  onClose={() => setBlog(null)}
                />
              ) : (
                bento && (
                  <ProductStage
                    messages={chat.messages}
                    products={byId}
                    reasons={chat.reasons}
                    favIds={favs.map((f) => f._id)}
                    cartIds={cart.map((c) => c._id)}
                    compare={compare}
                    compareHint={!!compareHint}
                    selectedId={open ? flow.productId || null : null}
                    busy={chat.status !== "idle"}
                    onOpen={view}
                    onToggleFav={toggleFav}
                    onToggleCompare={toggleCompare}
                    onAddToCart={(id) => addToCart(id)}
                    onCompare={() => sendMessage("Compare these")}
                    onAsk={(text) => void sendMessage(text)}
                    reads={reads}
                    awaitingAnswers={
                      !!lastAqua?.done &&
                      lastAqua.id ===
                        chat.messages[chat.messages.length - 1]?.id &&
                      !!parseQuickQuestions(lastAqua.full || lastAqua.text)
                    }
                  />
                )
              ))}
          </aside>
        )}
      </main>

      <HistoryDock
        open={dockOpen}
        drag={dockDrag}
        onOpenCatalogue={openCatalogue}
        onOpenHotPicks={
          (isTouch || isMobile) && hotPicks
            ? () => {
                setDockOpen(false);
                window.dispatchEvent(new Event(SHOW_HOT_PICKS));
              }
            : undefined
        }
        locked={locked}
        sessions={chat.sessions.filter(
          (s) =>
            !s.sessionId || !chat.savedChats.some((c) => c.id === s.sessionId),
        )}
        savedChats={chat.savedChats}
        onOpenSaved={openSavedChat}
        purchases={purchases}
        viewed={viewed
          .map((id) => byId.get(id))
          .filter((p): p is Product => !!p)}
        favIds={favs.map((f) => f._id)}
        cartIds={cart.map((c) => c._id)}
        coupons={coupons}
        onToggleFav={toggleFav}
        onAddToCart={(id) => addToCart(id)}
        onUseCoupon={applyCoupon}
        onClose={() => setDockOpen(false)}
        onNewChat={newChat}
        onRestore={restoreChat}
        onStartTour={() => {
          setDockOpen(false);
          setTourOpen(true);
        }}
        onRenameSaved={chat.renameSaved}
        onPinSaved={chat.pinSaved}
        onRenameSession={chat.renameSession}
        onPinSession={chat.pinSession}
        onDeleteSaved={chat.deleteSaved}
        onDeleteSession={chat.deleteSession}
        onView={view}
        userName={userName}
        authBusy={auth.busy}
        authError={auth.error}
        onSignIn={auth.signIn}
        onSignOut={auth.signOut}
        onOpenProfile={openProfile}
        reads={reads}
        readsDocked={readsDocked}
        readsInline={isMobile}
        onFloatReads={(readId) => {
          setReadsFocus(readId ?? null);
          dockReads(false);
          setDockOpen(false);
        }}
        thinking={showThinking}
        onToggleThinking={chat.aiMode === "live" ? toggleThinking : undefined}
        canView={canDispatch(flow, "VIEW")}
      />

      {/* Dims the chat behind a full sheet (the composer is hidden meanwhile).
          Tapping it tucks the sheet down to peek and brings the composer back. */}
      {sheetLayout && open && sheet === "full" && (
        <div
          aria-hidden="true"
          onClick={() => setSheet("peek")}
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 0,
            bottom: hideComposer ? 0 : composerH + mainPadB,
            zIndex: 29,
            background: "rgba(7,26,37,.28)",
            animation: "aqIn .25s ease both",
          }}
        />
      )}
      {sheetLayout && open && (
        <aside
          ref={sheetRef}
          aria-label="Workspace"
          className="aq-glass aq-sheet"
          data-dragging={dragH !== null}
          style={{
            position: "absolute",
            // Phones: edge to edge on the composer. Tablets: a centred card no
            // wider than 760px, floating just above the composer.
            left: isMobile ? 0 : "max(12px, calc((100% - 760px) / 2))",
            right: isMobile ? 0 : "max(12px, calc((100% - 760px) / 2))",
            bottom:
              (hideComposer ? 0 : composerH + mainPadB) + (isMobile ? 0 : 8),
            height:
              dragH !== null
                ? dragH
                : sheetLeaving
                  ? 0
                  : sheet === "full"
                    ? `calc(88dvh - ${(hideComposer ? 0 : composerH + mainPadB) + (isMobile ? 0 : 8)}px)`
                    : "34dvh",
            borderRadius: isMobile ? "24px 24px 0 0" : 24,
            zIndex: 30,
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
            transition:
              dragH !== null
                ? "none"
                : sheetLeaving
                  ? "height 260ms cubic-bezier(.4,0,1,1)"
                  : "height 360ms cubic-bezier(.22,.8,.24,1), bottom 320ms ease",
            animation: reducedMotion ? undefined : "aqSheetIn 320ms ease both",
          }}
        >
          <button
            type="button"
            className="aq-sheet-handle"
            onPointerDown={onHandleDown}
            onPointerMove={onHandleMove}
            onPointerUp={onHandleUp}
            onPointerCancel={() => {
              dragRef.current = null;
              setDragH(null);
            }}
            onClick={() => {
              // Pointer taps are handled on pointer-up; this is for keyboards.
              if (skipClickRef.current)
                return void (skipClickRef.current = false);
              setSheet((s) => (s === "full" ? "peek" : "full"));
            }}
            aria-label={
              sheet === "full"
                ? "Collapse panel (or drag)"
                : "Expand panel (or drag)"
            }
            aria-expanded={sheet === "full"}
          >
            <span />
          </button>
          <div style={{ flex: 1, minHeight: 0, position: "relative" }}>
            {panel}
          </div>
        </aside>
      )}

      {shop && (
        <ShopPopover
          tab={shop}
          onTab={setShop}
          onClose={() => setShop(null)}
          onChat={() => {
            setShop(null);
            focusComposer();
          }}
          {...shopShared}
          onView={(id) => {
            setShop(null);
            if (byId.has(id)) view(id);
          }}
          onCheckout={checkoutCart}
        />
      )}

      {toast && (
        <div
          aria-live="polite"
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 110,
            zIndex: 60,
            display: "flex",
            justifyContent: "center",
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              padding: "10px 16px",
              borderRadius: 999,
              background: "rgba(7,26,37,.88)",
              backdropFilter: "blur(22px)",
              color: "#fff",
              fontSize: 13,
              fontWeight: 600,
              boxShadow: "0 14px 30px rgba(7,26,37,.25)",
              animation: "aqPop .25s ease both",
            }}
          >
            {toast}
          </div>
        </div>
      )}

      {profileTab && token && userData?.user && (
        <ProfileDialog
          user={userData.user}
          token={token}
          purchases={purchases}
          initialTab={profileTab}
          locked={locked}
          onClose={() => setProfileTab(null)}
          onSaved={(patch, message) => {
            store({ type: "UPDATE_USER_DETAILS", payload: patch });
            showToast(message);
          }}
          onSignOut={() => {
            setProfileTab(null);
            void auth.signOut();
          }}
          {...shopShared}
          products={products}
          onView={(id) => {
            setProfileTab(null);
            if (byId.has(id)) view(id);
          }}
          onCheckout={() => {
            setProfileTab(null);
            checkoutCart();
          }}
          onChat={() => {
            setProfileTab(null);
            focusComposer();
          }}
        />
      )}

      {answerProducts && (
        <ProductsDrawer
          products={answerProducts
            .map((id) => byId.get(id))
            .filter((x): x is Product => !!x)}
          favIds={favs.map((f) => f._id)}
          cartIds={cart.map((c) => c._id)}
          compare={compare}
          mode={answerMode}
          canView={canDispatch(flow, "VIEW") && !locked}
          onView={(id) => {
            setAnswerProducts(null);
            view(id);
          }}
          onToggleFav={toggleFav}
          onToggleCompare={toggleCompare}
          onAddToCart={(id) => addToCart(id)}
          onCompare={() => {
            if (compare.length < 2) return hintComparePicks();
            setAnswerProducts(null);
            sendMessage("Compare these");
          }}
          onClose={() => setAnswerProducts(null)}
        />
      )}

      {/* Out of the way while paying, under an open phone panel and during the tour. */}
      {/* Phones keep the reads in the history sidebar instead (an accordion). */}
      {!readsDocked &&
        !isMobile &&
        !tourOpen &&
        // Split view: the reads live in the artifact box instead.
        !blog &&
        !bento &&
        !profileTab &&
        !(sheetLayout && open) &&
        !["checkout", "payment_pending", "payment_failed"].includes(
          flow.state,
        ) && (
          <BlogBar
            reads={reads}
            bottomOffset={hideComposer ? 0 : composerH + mainPadB}
            focusId={readsFocus}
            onDock={() => {
              setReadsFocus(null);
              dockReads(true);
              showToast("Water reads moved to your history sidebar");
            }}
          />
        )}

      {/* Floating "Recently bought / Popular" card: same quiet times as the reads bar. */}
      {!tourOpen &&
        !profileTab &&
        !(sheetLayout && open) &&
        ["welcome", "chatting", "product", "compare"].includes(flow.state) && (
          <DemandStrip
            products={byId}
            area={areaFromUser(userData?.user)}
            onOpen={view}
            bottomOffset={hideComposer ? 0 : composerH + mainPadB}
            touch={isTouch || isMobile}
            onOpenSidebar={
              isTouch || isMobile
                ? () => {
                    setShop(null);
                    setDockOpen(true);
                  }
                : undefined
            }
            // Split view: tucked into its edge bubble so it doesn't sit on
            // the chat or the artifact.
            autoTuck={
              (isTouch || isMobile || bento) && flow.state !== "welcome"
            }
            onReady={setHotPicks}
            onShowMap={() => setHotMap(true)}
          />
        )}
      {hotMap && (
        <HotPicksMap
          products={byId}
          area={areaFromUser(userData?.user)}
          onOpen={view}
          onClose={() => setHotMap(false)}
        />
      )}

      <AquaTour open={tourOpen} onClose={closeTour} />
    </div>
  );
}
