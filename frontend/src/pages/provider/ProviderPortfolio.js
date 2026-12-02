import { useState } from "react";
import Button from "../../components/common/Button";
import Card from "../../components/common/Card";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import EmptyState from "../../components/common/EmptyState";
import useAsync from "../../hooks/useAsync";
import { fileUrl, getErrorMessage } from "../../services/api";
import {
  deletePortfolioItem,
  getMyPortfolioItems,
  updatePortfolioItem,
} from "../../services/providerPortfolioService";

const MAX_ITEMS = 20;

// Loading function lives outside the component so it stays the same
// between renders (useAsync needs that).
const fetchItems = () => getMyPortfolioItems();

function VisibilityBadge({ isVisible }) {
  return (
    <span
      className={[
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
        isVisible
          ? "border-success-600/30 bg-success-50 text-success-600"
          : "border-line bg-stone-100 text-ink-muted",
      ].join(" ")}
    >
      {isVisible ? "Visible" : "Hidden"}
    </span>
  );
}

function PortfolioList({ initial }) {
  const [items, setItems] = useState(initial);
  const [busyId, setBusyId] = useState("");
  const [confirmId, setConfirmId] = useState("");
  const [error, setError] = useState("");

  const atLimit = items.length >= MAX_ITEMS;

  const toggleVisible = async (item) => {
    setError("");
    setBusyId(item.id);
    try {
      const updated = await updatePortfolioItem(item.id, {
        isVisible: !item.isVisible,
      });
      setItems((previous) =>
        previous.map((entry) => (entry.id === updated.id ? updated : entry))
      );
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId("");
    }
  };

  const removeItem = async (item) => {
    setError("");
    setBusyId(item.id);
    try {
      await deletePortfolioItem(item.id);
      setItems((previous) => previous.filter((entry) => entry.id !== item.id));
      setConfirmId("");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId("");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            My portfolio
          </h1>
          <p className="mt-2 text-sm text-ink-soft">
            {items.length} of {MAX_ITEMS} items. Show customers your best work.
            Hidden items are not shown publicly.
          </p>
        </div>
        {atLimit ? (
          <Button disabled>Add an item</Button>
        ) : (
          <Button to="/provider/portfolio/new">Add an item</Button>
        )}
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-danger-600/30 bg-danger-50 px-4 py-3 text-sm text-danger-600"
        >
          {error}
        </p>
      )}

      {items.length === 0 && (
        <EmptyState
          title="No portfolio items yet"
          message="Add photos of your past work to build trust with customers."
          actionLabel="Add an item"
          actionTo="/provider/portfolio/new"
        />
      )}

      {items.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <Card key={item.id} padding={false} className="overflow-hidden">
              <div className="aspect-[4/3] bg-stone-100">
                {item.images.length > 0 && (
                  <img
                    src={fileUrl(item.images[0].url)}
                    alt={item.title}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                )}
              </div>

              <div className="space-y-3 p-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-base font-semibold text-ink">
                      {item.title}
                    </h2>
                    <VisibilityBadge isVisible={item.isVisible} />
                  </div>
                  <p className="mt-1 text-xs text-ink-muted">
                    {item.images.length}{" "}
                    {item.images.length === 1 ? "image" : "images"}
                  </p>
                </div>

                {confirmId === item.id ? (
                  <div className="space-y-2">
                    <p className="text-sm text-ink-soft">
                      Delete this item and its images for good?
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="danger"
                        size="sm"
                        loading={busyId === item.id}
                        onClick={() => removeItem(item)}
                      >
                        Yes, delete
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={busyId === item.id}
                        onClick={() => setConfirmId("")}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      to={`/provider/portfolio/${item.id}/edit`}
                      variant="secondary"
                      size="sm"
                    >
                      Edit
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={busyId === item.id}
                      disabled={Boolean(busyId)}
                      onClick={() => toggleVisible(item)}
                    >
                      {item.isVisible ? "Hide" : "Show"}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={Boolean(busyId)}
                      onClick={() => setConfirmId(item.id)}
                    >
                      Delete
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function ProviderPortfolio() {
  const result = useAsync(fetchItems);

  if (result.status === "loading") {
    return <Loader label="Loading your portfolio..." />;
  }

  if (result.status === "error") {
    return (
      <ErrorState
        title="Could not load your portfolio"
        message={result.error}
        onRetry={result.reload}
      />
    );
  }

  return <PortfolioList initial={result.data.portfolios} />;
}

export default ProviderPortfolio;