import { useState } from "react";
import Button from "../common/Button";
import Input from "../common/Input";
import StarRating from "./StarRating";
import { getErrorMessage } from "../../services/api";

const MAX_COMMENT = 1000;
const RATING_WORDS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

// Used for writing a new review and for editing one.
// onSubmit({ rating, comment }) must return a promise; if it throws, the
// message is shown here and the form stays open.
function ReviewForm({
  idPrefix,
  initialRating = 0,
  initialComment = "",
  submitLabel,
  onSubmit,
  onCancel,
}) {
  const [rating, setRating] = useState(initialRating);
  const [comment, setComment] = useState(initialComment);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (rating < 1 || rating > 5) {
      setError("Choose a star rating from 1 to 5.");
      return;
    }
    if (comment.trim().length > MAX_COMMENT) {
      setError(`Your comment can be at most ${MAX_COMMENT} characters.`);
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({ rating, comment: comment.trim() });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {error && (
        <div
          role="alert"
          className="rounded-xl bg-danger-50 p-3 text-sm text-danger-600"
        >
          {error}
        </div>
      )}

      <div>
        <p className="mb-1 text-sm font-medium text-ink">Your rating</p>
        <div className="flex flex-wrap items-center gap-x-3">
          <StarRating
            value={rating}
            onChange={(next) => {
              setRating(next);
              setError("");
            }}
            disabled={submitting}
          />
          <span className="text-sm text-ink-soft" aria-live="polite">
            {RATING_WORDS[rating]}
          </span>
        </div>
      </div>

      <Input
        label="Your comment (optional)"
        name={`comment-${idPrefix}`}
        as="textarea"
        value={comment}
        onChange={(event) => {
          setComment(event.target.value);
          setError("");
        }}
        maxLength={MAX_COMMENT}
        hint={`${comment.length}/${MAX_COMMENT}. Your name is shortened on public reviews (for example Priya S.).`}
      />

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button type="submit" loading={submitting}>
          {submitLabel}
        </Button>
        {onCancel && (
          <Button variant="secondary" disabled={submitting} onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}

export default ReviewForm;