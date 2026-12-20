"use client";

import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ArrowDown,
  ArrowLeftRight,
  ChevronRight,
  ShoppingBag,
  X,
} from "lucide-react";
import type { Flow } from "@/utils/aquaFlow";
import logo from "@/assests/logo.png";
import { quotaLabel } from "@/services/ai";
import AquaAvatar from "./AquaAvatar";
import ArrowScroller from "./ArrowScroller";
import AquaDroplet from "./AquaDroplet";
import AquaLimitCard from "./AquaLimitCard";
import AquaReply from "./AquaReply";
import AquaThinking from "./AquaThinking";
import { INR } from "./catalogue";
import AquaSupportNote from "./AquaSupportNote";
import { suggestFollowUps } from "@/utils/aiFollowUps";
import Composer from "./Composer";
import CompareArtifact from "./CompareArtifact";
import HardnessCard from "./HardnessCard";
import type { Place } from "./hardnessData";
import MiniProductCard from "./MiniProductCard";
import ProductCard from "./ProductCard";
import { namedProducts } from "./replyProducts";
import { CopyQuestion } from "./ReplyActions";
import QuickQuestions from "./QuickQuestions";
import { parseQuickQuestions } from "./quizParse";
import ReplyAccordion from "./ReplyAccordion";
import WhileYouWait from "./WhileYouWait";
import { aquaConfig } from "./config";
import { isCompareAction } from "./compareAction";
import { useReducedMotion } from "./hooks";
import { ACTION_CHIPS, type AquaChat } from "./useAquaChat";
import type { ChatMessage, FlowDispatch, Mood, Product } from "./types";

// A reply's product cards in one horizontal row: arrows instead of a
// scrollbar, cards snap into place and the next one peeks in at the edge so
// the row reads as scrollable. Desktop shows ~3, phones ~1.5.
function ProductGrid({
  isMobile,
  children,
}: {
  isMobile: boolean;
  children: ReactNode;
}) {
  return (
    <ArrowScroller
      axis="x"
      wrapClassName="aq-cards-wrap"
      className={`aq-cards-row${isMobile ? " aq-cards-row-sm" : ""}`}
      label="products"
    >
      {children}
    </ArrowScroller>
  );
}

type Props = {
  // Desktop split view: the answers' products show in the artifact box beside
  // the chat, so the chat leaves their cards out.
  productsAside?: boolean;
  flow: Flow;
  dispatch: FlowDispatch;
  chat: AquaChat;
  products: Map<string, Product>;
  mood: Mood;
  dark: boolean;
  userName: string | null;
  isMobile: boolean;
  // The default address's place on the hardness map (signed in only).
  homeHardness?: Place | null;
  panelOpen: boolean;
  selectedProduct: Product | null;
  favIds: string[];
  cartIds: string[];
  compare: string[];
  // A Compare button was pressed without two picks: the cards' compare
  // buttons pulse for a moment.
  compareHint?: boolean;
  onOpen: (id: string) => void;
  onToggleFav: (id: string) => void;
  onToggleCompare: (id: string) => void;
  onClearCompare: () => void;
  // Opens a reply's comparison artifact in the panel (by message id).
  onOpenComparison: (messageId: string, ids: string[]) => void;
  // The message whose comparison the panel is showing, if any.
  openComparison: string | null;
  onAddToCart: (id: string) => void;
  onBuy: () => void;
  // Opens the drawer listing every product an answer names.
  onViewProducts: (ids: string[]) => void;
  // Compares every product an answer names (up to four) in one go.
  onCompareAll: (ids: string[]) => void;
  // productId: the product a question is about (a tagged reply's chips).
  onSend: (text: string, productId?: string | null) => boolean;
  // Opens Google sign-in; used by the daily-limit card.
  onSignIn: () => void;
  signingIn: boolean;
  signInError?: string;
  onFocusChange: (focused: boolean) => void;
  hideComposer: boolean;
  composerRef: (el: HTMLDivElement | null) => void;
  peekText: string;
  onPeekOpen: () => void;
  onPeekDismiss: () => void;
};

const COMPARE_MAX = 4;
// Characters at the end of a streaming reply that fade in.
const STREAM_TAIL = 14;

// The products an answer names: a swipeable row of small cards with one
// Compare button underneath. Sits beside the blog reads.
function AnswerProducts({
  ids,
  products,
  favIds,
  cartIds,
  onOpen,
  onToggleFav,
  onAddToCart,
  onViewAll,
  onCompareAll,
}: {
  ids: string[];
  products: Map<string, Product>;
  favIds: string[];
  cartIds: string[];
  onOpen: (id: string) => void;
  onToggleFav: (id: string) => void;
  onAddToCart: (id: string) => void;
  onViewAll: () => void;
  onCompareAll: () => void;
}) {
  const list = ids
    .map((id) => products.get(id))
    .filter((x): x is Product => !!x);
  if (!list.length) return null;
  const n = list.length;
  return (
    <section className="aq-card aq-ap" aria-label="Products in this answer">
      <div className="aq-reads-head">
        <span className="aq-reads-icon" aria-hidden="true">
          <ShoppingBag size={15} />
        </span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <b>{n === 1 ? "1 product" : `${n} products`} in this answer</b>
          <span>
            {n > 1 ? "Swipe to browse. Tap for details." : "Tap for details."}
          </span>
        </span>
        <button type="button" className="aq-ap-all" onClick={onViewAll}>
          View all
          <ChevronRight size={14} aria-hidden="true" />
        </button>
      </div>
      <ArrowScroller
        axis="x"
        wrapClassName="aq-ap-wrap"
        className="aq-ap-track"
        label="products"
      >
        {list.map((v) => (
          <MiniProductCard
            key={v.id}
            className="aq-ap-card"
            product={v}
            isFav={favIds.includes(v.id)}
            inCart={cartIds.includes(v.id)}
            onView={onOpen}
            onToggleFav={onToggleFav}
            onAddToCart={onAddToCart}
          />
        ))}
      </ArrowScroller>
      {n > 1 && (
        <button
          type="button"
          className="aq-btn aq-ap-compare"
          onClick={onCompareAll}
        >
          <ArrowLeftRight size={15} aria-hidden="true" />
          {n > COMPARE_MAX
            ? `Compare top ${COMPARE_MAX}`
            : n === 2
              ? "Compare both"
              : `Compare all ${n}`}
        </button>
      )}
    </section>
  );
}

function FillLoader({ size = 26 }: { size?: number }) {
  return (
    <span
      role="status"
      aria-label="Aqua is thinking"
      style={{
        position: "relative",
        display: "block",
        width: size,
        height: size,
        flexShrink: 0,
      }}
    >
      <img
        src={logo.src}
        alt=""
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "contain",
          opacity: 0.15,
          filter: "grayscale(1)",
        }}
      />
      <span
        style={{
          position: "absolute",
          inset: 0,
          clipPath: "inset(100% 0 0 0)",
          animation: "aqFill 1.25s cubic-bezier(.2,.7,.2,1) infinite",
        }}
      >
        <img
          src={logo.src}
          alt=""
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "contain",
          }}
        />
      </span>
    </span>
  );
}

// The products a finished answer names, cached per message id and text length.
// Pure memoisation (same input, same output), so filling the cache during render
// is safe; one lookup per catalogue.
function namedLookup(catalogue: Product[]) {
  const cache = new Map<string, string[]>();
  return (m: ChatMessage) => {
    const text = m.full || m.text || "";
    const key = `${m.id}:${text.length}`;
    let ids = cache.get(key);
    if (!ids) {
      ids = namedProducts(text, catalogue);
      cache.set(key, ids);
    }
    return ids;
  };
}

// Always mounted, in every flow state. Messages, product cards and the compare table render inline.
export default function Conversation(p: Props) {
  const reduced = useReducedMotion();
  // The welcome screen until there's a conversation, also while a panel (the
  // shop, a product, a comparison) was opened straight from it.
  const isWelcome = p.flow.state === "welcome" || !p.chat.messages.length;
  const busy = p.chat.status !== "idle";
  // The latest answer, if it ends with quick questions: they float above the
  // input until answered (the next message moves the chat on) or hidden.
  const last = p.chat.messages[p.chat.messages.length - 1];
  const lastQuiz =
    last?.role === "aqua" && last.ai && last.done && !last.error
      ? parseQuickQuestions(last.full || last.text)
      : null;
  const pendingQuiz = lastQuiz
    ? { id: last.id, questions: lastQuiz.questions }
    : null;
  const [quizHidden, setQuizHidden] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef(true);
  const [showJump, setShowJump] = useState(false);

  const firstName = (p.userName || "").trim().split(/\s+/)[0] || "";

  // The composer sits at the bottom on the welcome screen too, and is the same element
  // in the chat, so starting a conversation never moves or remounts it (no layout shift);
  // only its max-width eases out.
  // Destructured, not read as `p.composerRef`: a `*Ref` property read off `p`
  // makes the React Compiler lint treat every `p.*` read in render as a ref read.
  const { composerRef: setCompRef } = p;

  // Keep the newest message in view unless the reader scrolled up. Instant scrolling on
  // purpose: smooth scrolling emits intermediate scroll events that would unstick it.
  const contentRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el || isWelcome) return;
    if (stickRef.current) el.scrollTop = el.scrollHeight;
  }, [p.chat.messages, isWelcome]);
  useLayoutEffect(() => {
    const el = listRef.current;
    const content = contentRef.current;
    if (!el || !content) return;
    // Panel opening, cards loading images, etc. change height without a new message.
    const ro = new ResizeObserver(() => {
      if (stickRef.current) el.scrollTop = el.scrollHeight;
    });
    ro.observe(content);
    return () => ro.disconnect();
  }, [isWelcome]);

  const onScroll = () => {
    const el = listRef.current;
    if (!el) return;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    stickRef.current = atBottom;
    setShowJump(!atBottom);
  };

  const onChip = (label: string, productId?: string | null) => {
    if (ACTION_CHIPS.has(label) && p.flow.state === "product") return p.onBuy();
    p.onSend(label, productId);
  };

  // The product a message is about, as a tappable pill (opens the product).
  const productTag = (id: string | null | undefined, onDark = false) => {
    const prod = id ? p.products.get(id) : undefined;
    if (!prod) return null;
    return (
      <button
        type="button"
        className="aq-ptag"
        data-dark={onDark}
        onClick={() => p.onOpen(prod.id)}
        title={`Open ${prod.title}`}
      >
        {prod.photos[0] ? (
          <img src={prod.photos[0]} alt="" loading="lazy" />
        ) : (
          <span aria-hidden="true" className="aq-ptag-ph" />
        )}
        <span className="aq-ptag-title">{prod.title}</span>
        <span className="aq-ptag-price">{INR(prod.price)}</span>
      </button>
    );
  };

  const placeholder =
    p.selectedProduct && p.flow.state === "product"
      ? `Ask about ${p.selectedProduct.title}…`
      : isWelcome
        ? "Ask Aqua anything…"
        : "Message Aqua…";

  const parked = p.flow.state === "chatting" && p.flow.parked;
  const msgMax = p.panelOpen ? 860 : 760;

  // The "confirm with support" note goes under the most recent AI answer only.
  const latestAi = (() => {
    const ms = p.chat.messages;
    for (let i = ms.length - 1; i >= 0; i -= 1) {
      if (ms[i].role !== "aqua" || ms[i].typing) continue;
      if (!ms[i].ai) return null;
      const asked = ms
        .slice(0, i)
        .reverse()
        .find((x) => x.role === "user");
      return {
        id: ms[i].id,
        question: asked?.text || "",
        reply: ms[i].full || ms[i].text,
        chips: ms[i].chips || [],
      };
    }
    return null;
  })();
  // Suggested next questions under the latest AI answer: never one already asked,
  // nor one of the answer's own action chips.
  const followUps = latestAi
    ? suggestFollowUps(latestAi.question, latestAi.reply, [
        ...p.chat.messages.filter((x) => x.role === "user").map((x) => x.text),
        ...latestAi.chips,
      ])
    : [];

  // Products each finished answer names, worked out once per answer.
  // A new catalogue can name more products: the cache starts again.
  const named = useMemo(
    () => namedLookup([...p.products.values()]),
    [p.products],
  );

  const renderMessage = (m: ChatMessage) => {
    if (m.role === "user")
      return (
        <div
          key={m.id}
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-end",
            gap: 4,
          }}
        >
          <div
            className="aq-btn-dark aq-user-bubble"
            style={{
              opacity: m.stopped ? 0.6 : 1,
              transformOrigin: "100% 100%",
              animation: "aqUserIn .42s cubic-bezier(.2,.8,.2,1) both",
              maxWidth: "80%",
              padding: "12px 16px",
              borderRadius: "20px 20px 6px 20px",
              fontSize: 15,
              lineHeight: 1.5,
              fontWeight: 500,
              whiteSpace: "pre-wrap",
              overflowWrap: "anywhere",
            }}
          >
            {m.productId && p.products.get(m.productId) && (
              <span className="aq-ptag-about">
                {productTag(m.productId, true)}
              </span>
            )}
            {m.text}
          </div>
          {!!m.text && <CopyQuestion text={m.text} />}
          {m.stopped && (
            <span
              style={{
                fontSize: 11.5,
                fontWeight: 600,
                color: "var(--aq-mut2)",
              }}
            >
              Stopped
            </span>
          )}
          {m.unanswered && (
            <span
              style={{
                fontSize: 11.5,
                fontWeight: 600,
                color: "var(--aq-mut2)",
              }}
            >
              Not answered · daily limit reached
            </span>
          )}
        </div>
      );

    const cards = (m.products || [])
      .map((id) => p.products.get(id))
      .filter((x): x is Product => !!x);
    const table = (m.table || [])
      .map((id) => p.products.get(id))
      .filter((x): x is Product => !!x);
    // Everything the answer names plus its cards, for the products drawer:
    // offered when there's more than the cards show, or more than one to
    // look through.
    const inAnswer =
      m.done && !m.error && !m.table?.length
        ? [...new Set([...named(m), ...cards.map((c) => c.id)])].filter((id) =>
            p.products.has(id),
          )
        : [];
    const showAll =
      inAnswer.length > 1 ||
      inAnswer.some((id) => !cards.some((c) => c.id === id));
    // The products panel carries its own Compare all button.
    const chips = (m.chips || []).filter(
      (c) => !(showAll && inAnswer.length > 1 && isCompareAction(c)),
    );
    const streaming = !m.done && !m.typing;
    // Only the newest answer plays its entrance (not a restored history).
    const fresh = m.id === last?.id;
    // A finished answer ending in "Quick questions:" shows them as a form
    // under the reply, and the reply without them. Unparseable: plain text.
    const quiz =
      m.done && !m.error && m.ai ? parseQuickQuestions(m.full || m.text) : null;
    const replyText = quiz ? quiz.body : m.full || m.text;
    // A finished reply shows as an accordion (see ReplyAccordion).
    const accordion = !!m.text && !streaming && !!m.done && !m.thinkingLive;
    // The whole answer stays in its bubble; every product it suggests follows
    // as a portrait card in a grid that grows downwards.
    const bubble = {
      borderRadius: "6px 20px 20px 20px",
      padding: "13px 18px",
      fontSize: 15,
      lineHeight: 1.58,
      maxWidth: "100%",
      textWrap: "pretty",
      overflowWrap: "anywhere",
    } as const;
    return (
      <div
        key={m.id}
        style={{ display: "flex", gap: 10, alignItems: "flex-start" }}
      >
        <div
          style={{
            width: 30,
            flexShrink: 0,
            paddingTop: 2,
            animation: "aqChipIn .4s cubic-bezier(.2,.8,.2,1) both",
          }}
        >
          <AquaAvatar size={28} />
        </div>
        <div
          style={{
            flex: 1,
            minWidth: 0,
            display: "flex",
            flexDirection: "column",
            gap: 12,
            alignItems: "flex-start",
            animation: "aqAquaIn .5s cubic-bezier(.2,.8,.2,1) both",
          }}
        >
          {/* Finished answers lead with their products; the text follows. */}
          {m.done && cards.length > 0 && !p.productsAside && (
            <ProductGrid isMobile={p.isMobile}>
              {cards.map((c, i) => (
                <ProductCard
                  key={c.id}
                  product={c}
                  delay={i * 0.08}
                  compact={p.isMobile}
                  reason={p.chat.reasons[c.id]}
                  selected={p.panelOpen && p.flow.productId === c.id}
                  isFav={p.favIds.includes(c.id)}
                  inCart={p.cartIds.includes(c.id)}
                  inCompare={p.compare.includes(c.id)}
                  hintCompare={!!p.compareHint}
                  onOpen={p.onOpen}
                  onToggleFav={p.onToggleFav}
                  onToggleCompare={p.onToggleCompare}
                  onAddToCart={p.onAddToCart}
                />
              ))}
            </ProductGrid>
          )}
          {m.typing ? (
            <div
              className="aq-card"
              style={{
                borderRadius: "6px 20px 20px 20px",
                padding: "10px 16px 10px 12px",
                display: "flex",
                alignItems: "center",
                gap: 10,
              }}
            >
              <FillLoader />
              <span
                style={{
                  fontSize: 12.5,
                  fontWeight: 600,
                  color: "var(--aq-mut)",
                  whiteSpace: "nowrap",
                }}
              >
                Looking through the catalogue
              </span>
            </div>
          ) : m.error ? (
            <div
              role="alert"
              style={{
                borderRadius: "6px 20px 20px 20px",
                padding: "12px 16px",
                fontSize: 14,
                lineHeight: 1.5,
                maxWidth: "100%",
                background: "#FDECEC",
                border: "1px solid #F5C2C2",
                color: "#8A1F1F",
                display: "flex",
                flexDirection: "column",
                gap: 8,
                alignItems: "flex-start",
              }}
            >
              {m.partial && (
                <span
                  style={{ whiteSpace: "pre-wrap", color: "var(--aq-mut2)" }}
                >
                  {m.partial}
                </span>
              )}
              <span style={{ fontWeight: 600 }}>{m.text}</span>
              {m.retry && (
                <button
                  type="button"
                  className="aq-btn"
                  onClick={() => p.chat.retry(m.id)}
                  disabled={busy}
                  style={{
                    height: 34,
                    padding: "0 14px",
                    fontSize: 12.5,
                    background: "#B42318",
                    color: "#fff",
                  }}
                >
                  Try again
                </button>
              )}
            </div>
          ) : (
            (m.text || m.thoughts || m.thinkingLive) && (
              <div
                className="aq-card"
                style={{
                  ...bubble,
                  width: m.thinkingLive ? "100%" : undefined,
                }}
              >
                {/* Finished replies carry the pill in their header row. */}
                {m.productId && !accordion && (
                  <div style={{ marginBottom: 8 }}>
                    {productTag(m.productId)}
                  </div>
                )}
                {/* Finished: the thinking chip moves into the accordion's header row. */}
                {(m.thoughts || m.thinkingLive) && !accordion && (
                  <AquaThinking steps={m.thoughts} live={!!m.thinkingLive} />
                )}
                {/* Plain text while streaming (no half-parsed markdown); once
                    complete, formatted in an accordion with Copy / Listen. */}
                {m.text &&
                  (streaming ? (
                    // The newest words ink in softly as they arrive.
                    <span className="aq-stream">
                      {m.text.slice(0, -STREAM_TAIL)}
                      <span key={m.text.length} className="aq-stream-tail">
                        {m.text.slice(-STREAM_TAIL)}
                      </span>
                    </span>
                  ) : accordion ? (
                    <ReplyAccordion
                      id={m.id}
                      text={replyText}
                      defaultOpen={!(cards.length || inAnswer.length)}
                      lead={
                        m.thoughts?.length || productTag(m.productId) ? (
                          <>
                            {productTag(m.productId)}
                            {!!m.thoughts?.length && (
                              <AquaThinking steps={m.thoughts} live={false} />
                            )}
                          </>
                        ) : undefined
                      }
                    >
                      <AquaReply text={replyText} animate={fresh} />
                    </ReplyAccordion>
                  ) : (
                    <AquaReply text={replyText} animate={fresh} />
                  ))}
                {streaming && m.text && (
                  <span className="aq-stream-caret" aria-hidden="true" />
                )}
              </div>
            )
          )}
          {quiz && m.id !== pendingQuiz?.id && (
            <span className="aq-quiz-done">
              Quick questions · {quiz.questions.length}
            </span>
          )}
          {m.done && m.note && (
            <div
              style={{
                background: "rgba(255,248,236,.95)",
                border: "1px solid #F2E2C2",
                color: "#5C4413",
                padding: "10px 14px",
                borderRadius: 14,
                fontSize: 13,
                lineHeight: 1.5,
                maxWidth: "100%",
              }}
            >
              {m.note}
            </div>
          )}
          {m.done && table.length > 1 && (
            <CompareArtifact
              products={table}
              active={p.flow.state === "compare" && p.openComparison === m.id}
              onOpen={() =>
                p.onOpenComparison(
                  m.id,
                  table.map((x) => x.id),
                )
              }
            />
          )}
          {/* The answer's products and its action chips share a row. */}
          {m.done && !!chips.length && (
            <div className="aq-reply-tools">
              {chips.map((c, i) => (
                <button
                  key={c}
                  type="button"
                  className="aq-chip"
                  onClick={() => onChip(c, m.productId)}
                  style={{
                    animation: `aqChipIn .4s cubic-bezier(.2,.8,.2,1) ${i * 0.05}s both`,
                  }}
                >
                  {c}
                </button>
              ))}
            </div>
          )}
          {m.ai &&
            m.done &&
            m.id === latestAi?.id &&
            !p.chat.limit &&
            followUps.length > 0 && (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                  alignSelf: "stretch",
                  minWidth: 0,
                }}
              >
                {/* Phones: the chips speak for themselves; no label row. */}
                {!p.isMobile && (
                  <span className="aq-label" style={{ fontSize: 10.5 }}>
                    Ask a follow-up
                  </span>
                )}
                {/* One swipeable line (arrows on desktop), not a stack of rows. */}
                <ArrowScroller
                  axis="x"
                  wrapClassName="aq-followups-wrap"
                  className="aq-followups"
                  label="follow-up questions"
                >
                  {followUps.map((f, i) => (
                    <button
                      key={f}
                      type="button"
                      className="aq-chip aq-chip-soft"
                      onClick={() => p.onSend(f)}
                      style={{
                        animation: `aqChipIn .4s cubic-bezier(.2,.8,.2,1) ${0.1 + i * 0.05}s both`,
                      }}
                    >
                      {f}
                    </button>
                  ))}
                </ArrowScroller>
              </div>
            )}
          {/* Copy / Listen and Contact us on one line; Contact us opens below. */}
          {m.done &&
            !m.error &&
            (m.full || m.text) &&
            m.ai &&
            m.id === latestAi?.id && (
              <div className="aq-reply-foot">
                <AquaSupportNote question={latestAi.question} />
              </div>
            )}
          {/* Last, for a quick look without scrolling back up: blog reads on
              the left, the answer's products on the right
              (stacked on narrow screens; either one alone takes the row). */}
          <div className="aq-ans-split-wrap">
            <div className="aq-ans-split">
              {/* Slow answer: blog reads to read or listen to meanwhile. */}
              <WhileYouWait
                waiting={!m.done && !m.error && !m.text}
                latest={m.id === last?.id}
                // Beside the products, the reads show even on a quick answer.
                eager={showAll && m.id === last?.id}
              />
              {showAll && (
                <AnswerProducts
                  ids={inAnswer}
                  products={p.products}
                  favIds={p.favIds}
                  cartIds={p.cartIds}
                  onOpen={p.onOpen}
                  onToggleFav={p.onToggleFav}
                  onAddToCart={p.onAddToCart}
                  onViewAll={() => p.onViewProducts(inAnswer)}
                  onCompareAll={() => p.onCompareAll(inAnswer)}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      style={{
        flex: 1,
        minHeight: 0,
        display: "flex",
        flexDirection: "column",
        position: "relative",
      }}
    >
      <div
        ref={listRef}
        onScroll={onScroll}
        className="aq-noscroll"
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
          overflowX: "hidden",
          padding: "12px 12px",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {isWelcome ? (
          // margin:auto (not justify-content:center) keeps an overflowing hero scrollable.
          <div
            style={{
              margin: "auto 0",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              // Phones: tight, so the hero, the hardness card and the
              // composer share one screen without dead bands between them.
              gap: p.isMobile ? 12 : 18,
              textAlign: "center",
              padding: p.isMobile ? "4px 0 8px" : "8px 0 16px",
            }}
          >
            {/* Quiet hero, chat-app style: a small droplet, one greeting
                line, the question and a single line of help. No card. */}
            <div
              style={{
                position: "relative",
                display: "grid",
                placeItems: "center",
                width: p.isMobile ? 76 : 96,
                height: p.isMobile ? 76 : 96,
              }}
            >
              <div
                aria-hidden="true"
                style={{
                  position: "absolute",
                  inset: p.isMobile ? -24 : -32,
                  borderRadius: "50%",
                  background: p.dark
                    ? "radial-gradient(circle, rgba(255,255,255,.12) 0%, rgba(255,255,255,0) 68%)"
                    : "radial-gradient(circle, rgba(16,191,164,.18) 0%, rgba(16,191,164,0) 68%)",
                }}
              />
              <AquaDroplet
                mood={p.mood}
                size={p.isMobile ? 68 : 86}
                dark={p.dark}
                label="Aqua, the Aquakart assistant"
              />
            </div>
            <div
              className="aq-hero"
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: p.isMobile ? 6 : 10,
                maxWidth: 620,
              }}
            >
              <p className="aq-hero-greet">
                {firstName ? `Welcome back, ${firstName}` : "Hi, I'm Aqua"}{" "}
                <span aria-hidden="true" className="aq-wave">
                  👋
                </span>
              </p>
              <h1
                className="aq-display"
                style={{
                  margin: 0,
                  // Same page-title scale as the storefront (styles/tokens.css).
                  fontSize: "var(--ak-title)",
                  lineHeight: 1.1,
                  fontWeight: "var(--ak-title-weight)" as unknown as number,
                  letterSpacing: "var(--ak-title-tracking)",
                  textWrap: "balance",
                }}
              >
                What can I find for you today?
              </h1>
              <p
                style={{
                  margin: 0,
                  maxWidth: 500,
                  fontSize: p.isMobile ? 14 : 15.5,
                  lineHeight: 1.55,
                  color: "var(--aq-mut)",
                  textWrap: "pretty",
                }}
              >
                {firstName
                  ? "A fresh chat. Your earlier ones are in History."
                  : "Tell me about your water and home. I'll suggest what fits, and you can buy right here."}
              </p>
            </div>
            <HardnessCard
              onAsk={p.onSend}
              compact={p.isMobile}
              home={p.homeHardness}
            />
            {/* Phones: the starters sit above the message box instead
                (always in reach, no scrolling down past the card). */}
            {!p.isMobile && (
              <div
                data-tour="suggestions"
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "center",
                  gap: 10,
                  maxWidth: 720,
                }}
              >
                {aquaConfig.suggestionChips.map((c, i) => (
                  <button
                    key={c}
                    type="button"
                    className="aq-chip aq-chip-soft"
                    onClick={() => p.onSend(c)}
                    style={{
                      fontSize: 13.5,
                      padding: "8px 16px",
                      minHeight: 38,
                      animation: `aqChipIn .4s cubic-bezier(.2,.8,.2,1) ${0.2 + i * 0.06}s both`,
                    }}
                  >
                    {c}
                  </button>
                ))}
              </div>
            )}
            {aquaConfig.showFestive && (
              <button
                type="button"
                className="aq-card"
                onClick={() => p.onSend("Show offers on water softeners")}
                style={{
                  padding: "12px 16px",
                  cursor: "pointer",
                  color: "var(--aq-ink)",
                  textAlign: "left",
                  maxWidth: 560,
                  width: "100%",
                }}
              >
                <strong style={{ display: "block", fontSize: 15 }}>
                  Seasonal offers
                </strong>
                <span style={{ fontSize: 12.5, color: "var(--aq-mut)" }}>
                  Ask Aqua which products qualify. Discounts are confirmed by
                  the server at checkout.
                </span>
              </button>
            )}
            {aquaConfig.showTrust && (
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 16,
                  justifyContent: "center",
                  fontSize: 12.5,
                  color: "var(--aq-mut)",
                  fontWeight: 600,
                }}
              >
                <span>Payments through PhonePe</span>
                <span>Downloadable invoices</span>
                <span>Experts on WhatsApp</span>
              </div>
            )}
          </div>
        ) : (
          <div
            ref={contentRef}
            style={{
              width: "100%",
              maxWidth: msgMax,
              margin: "0 auto",
              display: "flex",
              flexDirection: "column",
              gap: 20,
            }}
          >
            {p.chat.messages.map(renderMessage)}
          </div>
        )}
      </div>

      <div
        ref={setCompRef}
        style={{
          padding: "6px 0 4px",
          flexShrink: 0,
          position: "relative",
          zIndex: 2,
        }}
      >
        {/* Anchored to the composer's top edge, so it never covers the text
            box however tall the composer stack gets. */}
        {showJump && !isWelcome && (
          <button
            type="button"
            className="aq-icon-btn"
            onClick={() => {
              stickRef.current = true;
              listRef.current?.scrollTo({
                top: listRef.current.scrollHeight,
                behavior: reduced ? "auto" : "smooth",
              });
            }}
            aria-label="Scroll to latest message"
            style={{
              position: "absolute",
              left: "50%",
              bottom: "calc(100% + 8px)",
              transform: "translateX(-50%)",
              width: 40,
              height: 40,
              zIndex: 3,
              background: "rgba(var(--aq-gl),.92)",
            }}
          >
            <ArrowDown size={18} />
          </button>
        )}
        <div
          style={{
            maxWidth: isWelcome ? 480 : 760,
            transition: "max-width .42s cubic-bezier(.22,.8,.24,1)",
            margin: "0 auto",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 10,
          }}
        >
          {p.peekText && (
            <div
              role="status"
              aria-live="polite"
              className="aq-glass"
              style={{
                width: "100%",
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "6px 6px 6px 10px",
                borderRadius: 20,
                background: "rgba(var(--aq-gl),.8)",
                animation: "aqAquaIn .4s cubic-bezier(.2,.8,.2,1) both",
              }}
            >
              <AquaAvatar size={22} />
              <span
                style={{
                  flex: 1,
                  minWidth: 0,
                  fontSize: 13,
                  lineHeight: 1.45,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {p.peekText}
              </span>
              <button
                type="button"
                className="aq-btn aq-btn-dark"
                onClick={p.onPeekOpen}
                style={{ height: 44, padding: "0 14px", fontSize: 12.5 }}
              >
                Open chat
              </button>
              <button
                type="button"
                className="aq-icon-btn"
                onClick={p.onPeekDismiss}
                aria-label="Dismiss preview"
                style={{
                  border: 0,
                  background: "transparent",
                  boxShadow: "none",
                }}
              >
                <X size={16} />
              </button>
            </div>
          )}
          {parked && (
            <button
              type="button"
              className="aq-btn aq-btn-primary"
              onClick={() => p.dispatch({ type: "RESUME" })}
              style={{
                height: 38,
                fontSize: 13,
                animation: "aqPop .3s ease both",
              }}
            >
              {p.flow.parked === "payment_failed"
                ? "Back to payment"
                : "Back to checkout"}
            </button>
          )}
          {p.compare.length > 0 && !p.hideComposer && (
            <div
              className="aq-btn-dark"
              style={{
                width: "100%",
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "6px 6px 6px 14px",
                borderRadius: 999,
                fontSize: 12.5,
                fontWeight: 600,
              }}
            >
              <span style={{ flex: 1 }}>
                {p.compare.length === 1
                  ? "1 product selected · pick one more to compare"
                  : `${p.compare.length} products selected`}
              </span>
              <button
                type="button"
                onClick={p.onClearCompare}
                style={{
                  border: 0,
                  background: "transparent",
                  color: "#B8C6CC",
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: "pointer",
                  minHeight: 32,
                }}
              >
                Clear
              </button>
              <button
                type="button"
                className="aq-btn"
                disabled={p.compare.length < 2}
                onClick={() => p.onSend("Compare these")}
                style={{
                  height: 32,
                  padding: "0 14px",
                  fontSize: 12.5,
                  background: "#008B68",
                  color: "#fff",
                }}
              >
                Compare
              </button>
            </div>
          )}
          {p.chat.limit && !p.hideComposer && (
            <AquaLimitCard
              limit={p.chat.limit}
              quota={p.chat.quota}
              onSignIn={p.onSignIn}
              signingIn={p.signingIn}
              signInError={p.signInError}
            />
          )}
          {isWelcome && p.isMobile && !p.hideComposer && (
            <div
              data-tour="suggestions"
              className="aq-starters aq-noscroll"
              role="group"
              aria-label="Suggestions"
            >
              {aquaConfig.suggestionChips.map((c, i) => (
                <button
                  key={c}
                  type="button"
                  className="aq-chip aq-chip-soft"
                  onClick={() => p.onSend(c)}
                  style={{
                    animation: `aqChipIn .4s cubic-bezier(.2,.8,.2,1) ${0.15 + i * 0.06}s both`,
                  }}
                >
                  {c}
                </button>
              ))}
            </div>
          )}
          {/* The latest answer's quick questions rise from the input. */}
          {!p.hideComposer && pendingQuiz && !p.chat.limit && (
            <div className="aq-quiz-dock">
              {quizHidden === pendingQuiz.id ? (
                <button
                  type="button"
                  className="aq-quiz-pill"
                  onClick={() => setQuizHidden(null)}
                >
                  Answer {pendingQuiz.questions.length} quick questions
                </button>
              ) : (
                <QuickQuestions
                  key={pendingQuiz.id}
                  className="aq-quiz-float"
                  questions={pendingQuiz.questions}
                  locked={busy}
                  onSend={(text) => p.onSend(text)}
                  onDismiss={() => setQuizHidden(pendingQuiz.id)}
                />
              )}
            </div>
          )}
          {!p.hideComposer && (
            <Composer
              placeholder={
                p.chat.limit ? "No questions left for today" : placeholder
              }
              busy={busy}
              large={false}
              disabled={!!p.chat.limit}
              counter={p.chat.quota ? quotaLabel(p.chat.quota) : ""}
              left={
                p.chat.quota
                  ? p.chat.quota.unlimited
                    ? "unlimited"
                    : p.chat.quota.remaining
                  : undefined
              }
              onSend={p.onSend}
              onTranscribe={p.chat.transcribe}
              onFocusChange={p.onFocusChange}
            />
          )}
        </div>
      </div>
    </div>
  );
}
