import { useCallback, useEffect, useRef, useState } from "react";
import { getProviderPortfolio } from "../../services/publicService";
import { getErrorMessage, fileUrl } from "../../services/api";
import Loader from "../common/Loader";
import ErrorState from "../common/ErrorState";
import ProfileSection from "./ProfileSection";
import { formatMonthYear } from "../../utils/formatUtils";

function PortfolioGallery({ providerId }) {
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState("loading"); // loading | ready | error
  const [errorMessage, setErrorMessage] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  // Which item and which of its images are open in the viewer
  const [viewer, setViewer] = useState(null);
  const closeRef = useRef(null);
  const isOpen = viewer !== null;

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");

    getProviderPortfolio(providerId)
      .then((list) => {
        if (cancelled) return;
        setItems(list);
        setStatus("ready");
      })
      .catch((error) => {
        if (cancelled) return;
        setErrorMessage(getErrorMessage(error));
        setStatus("error");
      });

    return () => {
      cancelled = true;
    };
  }, [providerId, reloadKey]);

  const close = useCallback(() => setViewer(null), []);

  const step = useCallback(
    (delta) => {
      setViewer((previous) => {
        if (!previous) return previous;
        const count = items[previous.itemIndex].images.length;
        return {
          ...previous,
          imageIndex: (previous.imageIndex + delta + count) % count,
        };
      });
    },
    [items]
  );

  // Keyboard (Esc, arrows), no page scrolling behind the viewer, focus the close button
  useEffect(() => {
    if (!isOpen) return undefined;

    const onKey = (event) => {
      if (event.key === "Escape") close();
      if (event.key === "ArrowRight") step(1);
      if (event.key === "ArrowLeft") step(-1);
    };

    document.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (closeRef.current) closeRef.current.focus();

    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, close, step]);

  const current = viewer ? items[viewer.itemIndex] : null;
  const currentImage = current ? current.images[viewer.imageIndex] : null;

  let content = null;

  if (status === "loading") {
    content = <Loader label="Loading portfolio..." />;
  } else if (status === "error") {
    content = (
      <ErrorState
        title="Could not load the portfolio"
        message={errorMessage}
        onRetry={() => setReloadKey((key) => key + 1)}
      />
    );
  } else if (items.length === 0) {
    content = (
      <p className="text-sm text-ink-muted">
        This provider has not added any portfolio work yet.
      </p>
    );
  } else {
    content = (
      <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
        {items.map((item, index) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => setViewer({ itemIndex: index, imageIndex: 0 })}
              className="group block w-full text-left"
              aria-label={`Open ${item.title}`}
            >
              <span className="relative block aspect-[4/3] overflow-hidden rounded-xl border border-line bg-canvas">
                <img
                  src={fileUrl(item.images[0].url)}
                  alt={item.title}
                  loading="lazy"
                  className="h-full w-full object-cover transition group-hover:scale-105"
                />
                {item.images.length > 1 && (
                  <span className="absolute bottom-2 right-2 rounded-full bg-surface px-2 py-0.5 text-xs font-medium text-ink shadow-soft">
                    {item.images.length} photos
                  </span>
                )}
              </span>
              <span className="mt-2 block truncate text-sm font-medium text-ink group-hover:text-brand-700">
                {item.title}
              </span>
            </button>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <>
      <ProfileSection
        id="portfolio"
        title="Portfolio"
        subtitle="Examples of the provider's past work."
      >
        {content}
      </ProfileSection>

      {current && currentImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/70 p-3 sm:p-6"
          onClick={close}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={current.title}
            onClick={(event) => event.stopPropagation()}
            className="max-h-full w-full max-w-3xl overflow-y-auto rounded-2xl bg-surface p-4 shadow-lift sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h3 className="text-lg font-semibold text-ink">
                  {current.title}
                </h3>
                {current.projectDate && (
                  <p className="text-xs text-ink-muted">
                    {formatMonthYear(current.projectDate)}
                  </p>
                )}
              </div>
              <button
                ref={closeRef}
                type="button"
                onClick={close}
                className="shrink-0 rounded-full border border-line px-4 py-1.5 text-sm font-medium text-ink hover:border-ink-muted"
              >
                Close
              </button>
            </div>

            <div className="mt-4 flex items-center justify-center rounded-xl bg-canvas">
              <img
                src={fileUrl(currentImage.url)}
                alt={`${current.title}, photo ${viewer.imageIndex + 1} of ${
                  current.images.length
                }`}
                className="max-h-[55vh] w-auto max-w-full rounded-xl object-contain"
              />
            </div>

            {current.images.length > 1 && (
              <div className="mt-4 flex items-center justify-center gap-4">
                <button
                  type="button"
                  onClick={() => step(-1)}
                  className="rounded-full border border-line px-4 py-2 text-sm font-medium text-ink hover:border-ink-muted"
                >
                  Previous
                </button>
                <span className="text-sm text-ink-soft">
                  {viewer.imageIndex + 1} / {current.images.length}
                </span>
                <button
                  type="button"
                  onClick={() => step(1)}
                  className="rounded-full border border-line px-4 py-2 text-sm font-medium text-ink hover:border-ink-muted"
                >
                  Next
                </button>
              </div>
            )}

            {current.description && (
              <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-ink-soft">
                {current.description}
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export default PortfolioGallery;