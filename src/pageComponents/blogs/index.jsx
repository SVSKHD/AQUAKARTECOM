import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import {
  ArrowRightIcon,
  BookOpenIcon,
  MagnifyingGlassIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";

import AquaLayout from "@/components/Layout/Layout";
import LazyImage from "@/components/image/LazyImage";
import KnowledgeFallback from "@/components/images/KnowledgeFallback";
import { AquaSkeletonGrid } from "@/components/loaders/AquaCardSkeleton";
import BlogServiceOperations from "@/services/blog";
import styles from "@/styles/knowledge.module.css";
import {
  PAGE_SIZE,
  SORTS,
  blogHref,
  buildTopics,
  filterCards,
  formatBlogDate,
  sortCards,
  toBlogCard,
} from "./library";

const LATEST_COUNT = 4;

const one = (value) => (Array.isArray(value) ? value[0] : value) || "";

const CardImage = ({ card, priority = false, sizes }) =>
  card.image ? (
    <LazyImage
      src={card.image}
      alt={card.imageAlt}
      className={styles.imageFill}
      fill
      priority={priority}
      sizes={sizes}
      imgClassName={styles.articleImage}
    />
  ) : (
    <KnowledgeFallback size={priority ? "lg" : "md"} label={card.topicLabel} />
  );

const Meta = ({ card }) => (
  <div className={styles.articleMeta}>
    {card.createdAt && (
      <time dateTime={card.createdAt}>{formatBlogDate(card.createdAt)}</time>
    )}
    <span>{card.readingMinutes} min read</span>
  </div>
);

const ArticleCard = ({ card }) => (
  <Link href={blogHref(card)} className={styles.articleCard}>
    <div className={styles.cardImage}>
      <CardImage
        card={card}
        sizes="(max-width: 600px) 100vw, (max-width: 1100px) 50vw, 25vw"
      />
    </div>
    <div className={styles.cardBody}>
      <span className={styles.cardTopic}>{card.topicLabel}</span>
      <h3>{card.title}</h3>
      <p>{card.shortDescription}</p>
      <Meta card={card} />
    </div>
  </Link>
);

const LatestSection = ({ cards }) => {
  const [lead, ...rest] = cards;
  return (
    <section className={styles.latest} aria-labelledby="latest-heading">
      <div className={styles.sectionHeading}>
        <h2 id="latest-heading">Latest guides</h2>
      </div>
      <div className={styles.latestGrid}>
        <Link href={blogHref(lead)} className={styles.leadCard}>
          <div className={styles.leadImage}>
            <CardImage
              card={lead}
              priority
              sizes="(max-width: 900px) 100vw, 60vw"
            />
          </div>
          <div className={styles.leadBody}>
            <span className={styles.cardTopic}>{lead.topicLabel}</span>
            <h3>{lead.title}</h3>
            <p>{lead.shortDescription}</p>
            <Meta card={lead} />
          </div>
        </Link>
        <ol className={styles.latestList}>
          {rest.map((card) => (
            <li key={card._id || card.slug}>
              <Link href={blogHref(card)} className={styles.latestItem}>
                <div className={styles.latestThumb}>
                  <CardImage card={card} sizes="120px" />
                </div>
                <div>
                  <span className={styles.cardTopic}>{card.topicLabel}</span>
                  <h3>{card.title}</h3>
                  <Meta card={card} />
                </div>
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
};

const AquaBlogComponent = ({ initialBlogs = [], initialError = "" }) => {
  const router = useRouter();
  const [cards, setCards] = useState(initialBlogs);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(initialError);

  // Filters live in the URL (/blogs?topic=softeners&q=tds&sort=quick) so a
  // filtered view can be shared and survives the back button.
  const [topic, setTopic] = useState(one(router.query.topic));
  const [query, setQuery] = useState(one(router.query.q));
  const [sort, setSort] = useState(
    SORTS.some((s) => s.key === one(router.query.sort))
      ? one(router.query.sort)
      : "newest",
  );
  const [visible, setVisible] = useState(PAGE_SIZE);

  // Not router.replace: every router navigation, shallow or not, raises the
  // app-wide route loader (_app.js), which would flash on each keystroke.
  // Keep Next's history state so back/forward still work.
  useEffect(() => {
    const params = new URLSearchParams();
    if (topic) params.set("topic", topic);
    if (query.trim()) params.set("q", query.trim());
    if (sort !== "newest") params.set("sort", sort);
    const search = params.toString();
    const url = `${window.location.pathname}${search ? `?${search}` : ""}`;
    if (url === `${window.location.pathname}${window.location.search}`) return;
    window.history.replaceState(
      { ...window.history.state, as: url, url },
      "",
      url,
    );
  }, [topic, query, sort]);

  // Any new filter starts the list from the top again.
  const restart = (setter) => (value) => {
    setter(value);
    setVisible(PAGE_SIZE);
  };
  const chooseTopic = restart(setTopic);
  const search = restart(setQuery);
  const chooseSort = restart(setSort);

  const topics = useMemo(() => buildTopics(cards), [cards]);
  const activeTopic = topics.find((t) => t.key === topic);

  const results = useMemo(
    () => sortCards(filterCards(cards, { topic, query }), sort),
    [cards, topic, query, sort],
  );

  // The plain library view leads with the newest posts; any filter, search or
  // other sort goes straight to the results.
  const browsing = !topic && !query.trim() && sort === "newest";
  const latest = browsing ? results.slice(0, LATEST_COUNT) : [];
  const library = browsing ? results.slice(LATEST_COUNT) : results;
  const shown = library.slice(0, visible);
  const remaining = library.length - shown.length;

  const lastUpdated = useMemo(
    () => sortCards(cards, "newest")[0]?.createdAt,
    [cards],
  );

  const clearFilters = () => {
    setTopic("");
    setQuery("");
    setSort("newest");
    setVisible(PAGE_SIZE);
  };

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

  return (
    <AquaLayout blogListData={cards}>
      <main className={styles.page}>
        <div className={styles.shell}>
          <header className={styles.hero}>
            <div className={styles.heroCopy}>
              <span className={styles.eyebrow}>Aquakart knowledge</span>
              <h1>
                Understand your water.
                <span>Choose with confidence.</span>
              </h1>
              <p>
                Straightforward guidance on hard water, purification,
                maintenance and choosing the right system for your home.
              </p>
            </div>
            {cards.length > 0 && (
              <dl className={styles.heroStats}>
                <div>
                  <dt>Guides</dt>
                  <dd>{cards.length}</dd>
                </div>
                <div>
                  <dt>Topics</dt>
                  <dd>{topics.length}</dd>
                </div>
                {lastUpdated && (
                  <div>
                    <dt>Latest</dt>
                    <dd>
                      <time dateTime={lastUpdated}>
                        {formatBlogDate(lastUpdated)}
                      </time>
                    </dd>
                  </div>
                )}
              </dl>
            )}
          </header>

          <section className={styles.toolbar} aria-label="Find a water guide">
            <label className={styles.search}>
              <MagnifyingGlassIcon aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(event) => search(event.target.value)}
                placeholder="Search guides: RO, TDS, hard water…"
                aria-label="Search water guides"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => search("")}
                  aria-label="Clear search"
                >
                  <XMarkIcon />
                </button>
              )}
            </label>
            <div className={styles.topicList} role="group" aria-label="Topics">
              <button
                type="button"
                aria-pressed={!topic}
                onClick={() => chooseTopic("")}
                className={!topic ? styles.activeTopic : ""}
              >
                All <span>{cards.length}</span>
              </button>
              {topics.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={topic === item.key}
                  onClick={() =>
                    chooseTopic(topic === item.key ? "" : item.key)
                  }
                  className={topic === item.key ? styles.activeTopic : ""}
                >
                  {item.label} <span>{item.count}</span>
                </button>
              ))}
            </div>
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
          ) : (
            <>
              {latest.length > 0 && <LatestSection cards={latest} />}

              {library.length > 0 && (
                <section
                  className={styles.librarySection}
                  aria-labelledby="library-heading"
                >
                  <div className={styles.sectionHeading}>
                    <h2 id="library-heading">
                      {browsing
                        ? "All guides"
                        : (activeTopic?.label ?? "Results")}
                    </h2>
                    <p aria-live="polite">
                      {resultLabel}
                      {!browsing && (
                        <button type="button" onClick={clearFilters}>
                          Clear
                        </button>
                      )}
                    </p>
                  </div>
                  <div className={styles.articleGrid}>
                    {shown.map((card) => (
                      <ArticleCard key={card._id || card.slug} card={card} />
                    ))}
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
                          {shown.length} of {library.length}
                        </span>
                      </button>
                    </div>
                  )}
                </section>
              )}
            </>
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
    </AquaLayout>
  );
};

export default AquaBlogComponent;
