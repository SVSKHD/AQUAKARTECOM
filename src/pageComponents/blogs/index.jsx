import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useReducedMotion,
} from "framer-motion";
import {
  ArrowRightIcon,
  BookOpenIcon,
  MagnifyingGlassIcon,
  Squares2X2Icon,
  XMarkIcon,
} from "@heroicons/react/24/outline";

import AquaLayout from "@/components/Layout/Layout";
import { AquaSkeletonGrid } from "@/components/loaders/AquaCardSkeleton";
import BlogServiceOperations from "@/services/blog";
import styles from "@/styles/knowledge.module.css";
import BlogCard from "./BlogCard";
import QuickView from "./QuickView";
import Spotlight from "./Spotlight";
import TopicShelf from "./TopicShelf";
import {
  PAGE_SIZE,
  SORTS,
  buildTopics,
  filterCards,
  formatBlogDate,
  sortCards,
  toBlogCard,
} from "./library";

const SPOTLIGHT_COUNT = 5;

const one = (value) => (Array.isArray(value) ? value[0] : value) || "";

const isTyping = (el) =>
  el instanceof HTMLElement &&
  (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

const AquaBlogComponent = ({ initialBlogs = [], initialError = "" }) => {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const searchRef = useRef(null);
  const [cards, setCards] = useState(initialBlogs);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(initialError);

  // Filters live in the URL (/blogs?topic=softeners&q=tds&sort=quick&view=grid)
  // so a view can be shared and survives a reload.
  const [topic, setTopic] = useState(one(router.query.topic));
  const [query, setQuery] = useState(one(router.query.q));
  const [sort, setSort] = useState(
    SORTS.some((s) => s.key === one(router.query.sort))
      ? one(router.query.sort)
      : "newest",
  );
  const [view, setView] = useState(
    one(router.query.view) === "grid" ? "grid" : "",
  );
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [preview, setPreview] = useState({ list: [], index: null });

  // Not router.replace: every router navigation, shallow or not, raises the
  // app-wide route loader (_app.js), which would flash on each keystroke.
  // Keep Next's history state so back/forward still work.
  useEffect(() => {
    const params = new URLSearchParams();
    if (topic) params.set("topic", topic);
    if (query.trim()) params.set("q", query.trim());
    if (sort !== "newest") params.set("sort", sort);
    if (view) params.set("view", view);
    const search = params.toString();
    const url = `${window.location.pathname}${search ? `?${search}` : ""}`;
    if (url === `${window.location.pathname}${window.location.search}`) return;
    window.history.replaceState(
      { ...window.history.state, as: url, url },
      "",
      url,
    );
  }, [topic, query, sort, view]);

  // "/" jumps to search from anywhere on the page.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "/" || isTyping(e.target)) return;
      e.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Any new filter starts the list from the top again.
  const restart = (setter) => (value) => {
    setter(value);
    setVisible(PAGE_SIZE);
  };
  const chooseTopic = restart(setTopic);
  const search = restart(setQuery);
  const chooseSort = restart(setSort);

  const clearFilters = () => {
    setTopic("");
    setQuery("");
    setSort("newest");
    setView("");
    setVisible(PAGE_SIZE);
  };

  const seeTopic = (key) => {
    chooseTopic(key);
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  };

  const topics = useMemo(() => buildTopics(cards), [cards]);
  const activeTopic = topics.find((t) => t.key === topic);
  const newest = useMemo(() => sortCards(cards, "newest"), [cards]);

  const results = useMemo(
    () => sortCards(filterCards(cards, { topic, query }), sort),
    [cards, topic, query, sort],
  );

  // The library opens on the spotlight and topic shelves; any filter, search,
  // other sort or "browse all" switches to the results grid.
  const browsing = !topic && !query.trim() && sort === "newest" && !view;
  const shown = results.slice(0, visible);
  const remaining = results.length - shown.length;

  const shelves = useMemo(
    () =>
      topics.map((t) => ({
        topic: t,
        cards: newest.filter((c) => c.topic === t.key),
      })),
    [topics, newest],
  );
  const spotlight = newest.slice(0, SPOTLIGHT_COUNT);

  const openPreview = (list) => (card) =>
    setPreview({ list, index: list.indexOf(card) });
  const setPreviewIndex = useCallback(
    (index) => setPreview((p) => ({ ...p, index })),
    [],
  );
  const closePreview = useCallback(
    () => setPreview((p) => ({ ...p, index: null })),
    [],
  );

  const handleRetry = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await BlogServiceOperations.AllBlogs();
      const list = response?.data?.data;
      setCards(Array.isArray(list) ? list.map(toBlogCard) : []);
    } catch {
      setError("We could not load the knowledge library. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const resultLabel = (() => {
    const count = `${results.length} ${results.length === 1 ? "guide" : "guides"}`;
    const where = activeTopic ? ` in ${activeTopic.label}` : "";
    const what = query.trim() ? ` matching “${query.trim()}”` : "";
    return `${count}${where}${what}`;
  })();

  const chips = [{ key: "", label: "All", count: cards.length }, ...topics];

  return (
    <AquaLayout blogListData={cards}>
      <main className={styles.page}>
        <div className={styles.shell}>
          <header className={styles.intro}>
            <div>
              <span className={styles.eyebrow}>Aquakart knowledge</span>
              <h1>
                Understand your water. <span>Choose with confidence.</span>
              </h1>
            </div>
            {cards.length > 0 && (
              <dl className={styles.introStats}>
                <div>
                  <dt>Guides</dt>
                  <dd>{cards.length}</dd>
                </div>
                <div>
                  <dt>Topics</dt>
                  <dd>{topics.length}</dd>
                </div>
                {newest[0]?.createdAt && (
                  <div>
                    <dt>Updated</dt>
                    <dd>
                      <time dateTime={newest[0].createdAt}>
                        {formatBlogDate(newest[0].createdAt)}
                      </time>
                    </dd>
                  </div>
                )}
              </dl>
            )}
          </header>

          {browsing && !loading && !error && spotlight.length > 0 && (
            <Spotlight cards={spotlight} onPreview={openPreview(spotlight)} />
          )}

          <section className={styles.toolbar} aria-label="Find a water guide">
            <label className={styles.search}>
              <MagnifyingGlassIcon aria-hidden="true" />
              <input
                ref={searchRef}
                type="search"
                value={query}
                onChange={(event) => search(event.target.value)}
                placeholder="Search guides"
                aria-label="Search water guides"
                aria-keyshortcuts="/"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => search("")}
                  aria-label="Clear search"
                >
                  <XMarkIcon />
                </button>
              ) : (
                <kbd aria-hidden="true">/</kbd>
              )}
            </label>
            <LayoutGroup id="topics">
              <div
                className={styles.topicList}
                role="group"
                aria-label="Topics"
              >
                {chips.map((item) => {
                  const on = topic === item.key;
                  return (
                    <button
                      key={item.key || "all"}
                      type="button"
                      aria-pressed={on}
                      onClick={() =>
                        chooseTopic(on && item.key ? "" : item.key)
                      }
                      className={on ? styles.activeTopic : ""}
                    >
                      {on && (
                        <motion.span
                          layoutId="topic-pill"
                          className={styles.topicPill}
                          transition={
                            reduceMotion
                              ? { duration: 0 }
                              : { type: "spring", stiffness: 500, damping: 38 }
                          }
                        />
                      )}
                      <span className={styles.topicText}>
                        {item.label} <small>{item.count}</small>
                      </span>
                    </button>
                  );
                })}
              </div>
            </LayoutGroup>
            <label className={styles.sort}>
              <span className="sr-only">Sort guides</span>
              <select
                value={sort}
                onChange={(event) => chooseSort(event.target.value)}
              >
                {SORTS.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          </section>

          {loading ? (
            <div className="mt-8">
              <AquaSkeletonGrid count={4} variant="article" />
            </div>
          ) : error ? (
            <section className={styles.emptyState}>
              <BookOpenIcon />
              <h2>Knowledge is temporarily unavailable</h2>
              <p>{error}</p>
              <button type="button" onClick={handleRetry}>
                Try again
              </button>
            </section>
          ) : results.length === 0 ? (
            <section className={styles.emptyState}>
              <MagnifyingGlassIcon />
              <h2>No matching guides</h2>
              <p>Try fewer words, or browse every topic.</p>
              <button type="button" onClick={clearFilters}>
                Show all guides
              </button>
            </section>
          ) : browsing ? (
            <>
              {shelves.map(({ topic: t, cards: list }) => (
                <TopicShelf
                  key={t.key}
                  topic={t}
                  cards={list}
                  onSeeAll={seeTopic}
                  onPreview={openPreview(list)}
                />
              ))}
              <div className={styles.browseAll}>
                <button
                  type="button"
                  onClick={() => {
                    setView("grid");
                    setVisible(PAGE_SIZE);
                  }}
                >
                  <Squares2X2Icon aria-hidden="true" />
                  Browse all {cards.length} guides
                  <ArrowRightIcon aria-hidden="true" />
                </button>
              </div>
            </>
          ) : (
            <section
              className={styles.results}
              aria-labelledby="results-heading"
            >
              <div className={styles.resultsHead}>
                <h2 id="results-heading">
                  {activeTopic?.label ??
                    (query.trim() ? "Results" : "All guides")}
                </h2>
                <p aria-live="polite">
                  {resultLabel}
                  <button type="button" onClick={clearFilters}>
                    Back to library
                  </button>
                </p>
              </div>
              <div className={styles.grid}>
                <AnimatePresence mode="popLayout" initial={false}>
                  {shown.map((card) => (
                    <motion.div
                      key={card._id || card.slug}
                      layout={!reduceMotion}
                      initial={
                        reduceMotion ? false : { opacity: 0, scale: 0.97 }
                      }
                      animate={{ opacity: 1, scale: 1 }}
                      exit={
                        reduceMotion ? undefined : { opacity: 0, scale: 0.97 }
                      }
                      transition={{ duration: 0.22 }}
                    >
                      <BlogCard card={card} onPreview={openPreview(results)} />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
              {remaining > 0 && (
                <div className={styles.moreRow}>
                  <button
                    type="button"
                    onClick={() => setVisible((v) => v + PAGE_SIZE)}
                    className={styles.moreButton}
                  >
                    Show {Math.min(PAGE_SIZE, remaining)} more
                    <span>
                      {shown.length} of {results.length}
                    </span>
                  </button>
                </div>
              )}
            </section>
          )}

          <section className={styles.expertCta}>
            <div>
              <span className={styles.eyebrow}>Need a specific answer?</span>
              <h2>Turn what you learned into the right water solution.</h2>
              <p>
                Tell us about your source water, household and concern. An
                Aquakart expert can help narrow the options.
              </p>
            </div>
            <div>
              <Link href="/contact-us" className={styles.primaryAction}>
                Ask a water expert <ArrowRightIcon />
              </Link>
              <Link href="/softener-planner" className={styles.secondaryAction}>
                Use the softener planner
              </Link>
            </div>
          </section>
        </div>
      </main>

      <QuickView
        cards={preview.list}
        index={preview.index}
        onIndex={setPreviewIndex}
        onClose={closePreview}
      />
    </AquaLayout>
  );
};

export default AquaBlogComponent;
