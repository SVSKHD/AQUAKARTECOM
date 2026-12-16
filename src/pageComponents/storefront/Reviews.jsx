import { useCallback, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { StarIcon } from "@heroicons/react/24/solid";

import AquaToast from "@/components/reusables/react-toastify";
import ProductServiceOperations from "@/services/products";
import useDialog from "@/utils/dialog";

import { Stars, cx } from "./ui";
import s from "./storefront.module.css";

const formatDate = (value) => {
  const d = new Date(value || "");
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
};

const errorMessage = (error, fallback) =>
  error?.response?.data?.message || error?.message || fallback;

const listOf = (response) => {
  const payload = response?.data?.data || response?.data || {};
  if (Array.isArray(payload)) return payload;
  return Array.isArray(payload?.reviews) ? payload.reviews : [];
};

// Reviews on the product page. The summary and list arrive with the page
// (server HTML); signed-in customers write, change or delete their own
// review through the same endpoints as before.
export default function Reviews({ productId, view, initialReviews }) {
  const { openAuthDialog } = useDialog();
  const userData = useSelector((state) => state.userData);
  const token = userData?.token;
  const userId = userData?.user?._id;
  const userName =
    userData?.user?.name || userData?.user?.email?.split("@")[0] || "";

  const [reviews, setReviews] = useState(initialReviews || []);
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);

  // Once the list changes on the client, the summary follows the list.
  const [summary, setSummary] = useState(null);
  const average = summary ? summary.average : view.rating;
  const count = summary ? summary.count : view.reviewCount;

  const shown = useMemo(
    () =>
      reviews
        .filter((r) => Number(r?.rating) > 0)
        .sort(
          (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0),
        ),
    [reviews],
  );
  const mine = userId ? reviews.find((r) => r?.user === userId) : null;

  const refresh = useCallback(async () => {
    const list = listOf(
      await ProductServiceOperations.GetProductReviews(productId),
    );
    setReviews(list);
    const rated = list.filter((r) => Number(r?.rating) > 0);
    setSummary({
      count: rated.length,
      average: rated.length
        ? rated.reduce((sum, r) => sum + Number(r.rating), 0) / rated.length
        : null,
    });
  }, [productId]);

  const startWriting = () => {
    if (!token) {
      openAuthDialog();
      return;
    }
    setRating(Number(mine?.rating) || 0);
    setComment(mine?.comment || "");
    setOpen(true);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!rating) {
      AquaToast({ message: "Choose a rating", type: "error" });
      return;
    }
    setBusy(true);
    try {
      if (mine?._id) {
        await ProductServiceOperations.UpdateProductReview(
          productId,
          { reviewId: mine._id, rating, comment: comment.trim(), userName },
          token,
        );
      } else {
        await ProductServiceOperations.AddProductReview(
          productId,
          { rating, comment: comment.trim(), userName },
          token,
        );
      }
      AquaToast({
        message: mine ? "Review updated" : "Review posted",
        type: "success",
      });
      setOpen(false);
      await refresh();
    } catch (error) {
      AquaToast({
        message: errorMessage(error, "Could not save the review"),
        type: "error",
      });
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!mine?._id) return;
    setBusy(true);
    try {
      await ProductServiceOperations.DeleteProductReview(
        productId,
        mine._id,
        token,
      );
      AquaToast({ message: "Review deleted", type: "success" });
      setOpen(false);
      await refresh();
    } catch (error) {
      AquaToast({
        message: errorMessage(error, "Could not delete the review"),
        type: "error",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={s.section} id="reviews" aria-labelledby="pp-reviews">
      <div className={s.sectionHead}>
        <h2 className={s.sectionTitle} id="pp-reviews">
          Reviews
        </h2>
      </div>
      <div className={s.panel}>
        {average && count ? (
          <div className={s.reviewSummary}>
            <span className={s.reviewScore}>{average.toFixed(1)}</span>
            <div>
              <Stars value={average} />
              <p
                className={s.muted}
                style={{ margin: "4px 0 0", fontSize: 14 }}
              >
                {count} {count === 1 ? "review" : "reviews"}
              </p>
            </div>
          </div>
        ) : (
          <p className={s.muted} style={{ margin: 0 }}>
            No reviews yet.
          </p>
        )}

        {!open && (
          <div className={s.reviewActions}>
            <button
              type="button"
              className={s.buttonSecondary}
              onClick={startWriting}
            >
              {mine ? "Edit your review" : "Write a review"}
            </button>
            {!token && (
              <span className={s.muted} style={{ fontSize: 14 }}>
                Sign in to write a review.
              </span>
            )}
          </div>
        )}

        {open && (
          <form className={s.reviewForm} onSubmit={submit}>
            <fieldset className={s.ratingPicker}>
              <legend className={s.fieldLabel}>Your rating</legend>
              <div>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={n <= rating}
                    aria-label={`${n} ${n === 1 ? "star" : "stars"}`}
                    onClick={() => setRating(n)}
                  >
                    <StarIcon
                      className={cx(s.star, n > rating && s.starEmpty)}
                    />
                  </button>
                ))}
              </div>
            </fieldset>
            <label className={s.field}>
              <span className={s.fieldLabel}>Your review</span>
              <textarea
                className={s.textarea}
                value={comment}
                maxLength={1000}
                rows={4}
                onChange={(e) => setComment(e.target.value)}
                placeholder="What changed after installation"
              />
            </label>
            <div className={s.reviewActions} style={{ marginTop: 0 }}>
              <button type="submit" className={s.button} disabled={busy}>
                {mine ? "Update review" : "Post review"}
              </button>
              <button
                type="button"
                className={s.buttonQuiet}
                onClick={() => setOpen(false)}
                disabled={busy}
              >
                Cancel
              </button>
              {mine && (
                <button
                  type="button"
                  className={cx(s.buttonQuiet, s.dangerQuiet)}
                  onClick={remove}
                  disabled={busy}
                >
                  Delete review
                </button>
              )}
            </div>
          </form>
        )}

        {shown.length > 0 && (
          <ul className={s.reviewList}>
            {shown.slice(0, 12).map((r) => (
              <li key={String(r._id || `${r.name}-${r.createdAt}`)}>
                <div className={s.reviewMeta}>
                  <Stars value={Number(r.rating)} />
                  <span>{(r.name || "").trim() || "Anonymous"}</span>
                  {r.createdAt && (
                    <time dateTime={r.createdAt}>
                      {formatDate(r.createdAt)}
                    </time>
                  )}
                </div>
                {r.comment && <p>{r.comment}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
