import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Button from "../../components/common/Button";
import Card from "../../components/common/Card";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import EmptyState from "../../components/common/EmptyState";
import ActiveBadge from "../../components/admin/ActiveBadge";
import useAsync from "../../hooks/useAsync";
import { getErrorMessage } from "../../services/api";
import {
  getAdminCategories,
  setAdminCategoryStatus,
} from "../../services/adminService";

function AdminCategories() {
  const location = useLocation();
  const navigate = useNavigate();
  const categories = useAsync(getAdminCategories);

  const [items, setItems] = useState([]);
  const [notice, setNotice] = useState(location.state?.notice || "");
  const [confirmId, setConfirmId] = useState(null); // category waiting for "Yes, deactivate"
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState("");

  // The success message from the form page is shown once, then cleared
  // from the router state so a refresh does not show it again.
  useEffect(() => {
    if (location.state?.notice) {
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.state, location.pathname, navigate]);

  // Keep a local copy of the list so one row can change without reloading.
  useEffect(() => {
    if (categories.status === "ready") {
      setItems(categories.data);
    }
  }, [categories.status, categories.data]);

  const changeStatus = async (category, isActive) => {
    setBusyId(category._id);
    setActionError("");
    setNotice("");

    try {
      const saved = await setAdminCategoryStatus(category._id, isActive);
      setItems((previous) =>
        previous.map((item) => (item._id === saved._id ? saved : item))
      );
      setNotice(
        isActive
          ? `"${saved.name}" is active again.`
          : `"${saved.name}" was deactivated.`
      );
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      setConfirmId(null);
      setBusyId(null);
    }
  };

  const activeCount = items.filter((item) => item.isActive).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Categories
          </h1>
          <p className="mt-2 text-sm text-ink-soft">
            The groups that services belong to. Categories are never deleted,
            only deactivated.
          </p>
        </div>
        <Button to="/admin/categories/new">Add category</Button>
      </div>

      {notice && (
        <p
          role="status"
          className="rounded-xl border border-success-600/20 bg-success-50 p-3 text-sm text-success-600"
        >
          {notice}
        </p>
      )}

      {actionError && (
        <p
          role="alert"
          className="rounded-xl border border-danger-600/20 bg-danger-50 p-3 text-sm text-danger-600"
        >
          {actionError}
        </p>
      )}

      {categories.status === "loading" && (
        <Loader label="Loading categories..." />
      )}

      {categories.status === "error" && (
        <ErrorState
          title="Could not load categories"
          message={categories.error}
          onRetry={categories.reload}
        />
      )}

      {categories.status === "ready" && items.length === 0 && (
        <EmptyState
          title="No categories yet"
          message="Add the first category so providers can create services."
          actionLabel="Add category"
          actionTo="/admin/categories/new"
        />
      )}

      {categories.status === "ready" && items.length > 0 && (
        <>
          <p className="text-sm text-ink-soft">
            {items.length} {items.length === 1 ? "category" : "categories"},{" "}
            {activeCount} active
          </p>

          <div className="space-y-3">
            {items.map((category) => {
              const busy = busyId === category._id;
              const confirming = confirmId === category._id;

              return (
                <Card key={category._id}>
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium text-ink">{category.name}</p>
                        <ActiveBadge active={category.isActive} />
                      </div>
                      <p className="mt-1 break-all text-xs text-ink-muted">
                        /{category.slug} &middot; order {category.displayOrder}
                      </p>
                      {category.description ? (
                        <p className="mt-2 line-clamp-2 text-sm text-ink-soft">
                          {category.description}
                        </p>
                      ) : null}
                    </div>

                    {!confirming && (
                      <div className="flex shrink-0 flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          to={`/admin/categories/${category._id}/edit`}
                        >
                          Edit
                        </Button>
                        {category.isActive ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={busy}
                            onClick={() => setConfirmId(category._id)}
                          >
                            Deactivate
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            loading={busy}
                            onClick={() => changeStatus(category, true)}
                          >
                            Activate
                          </Button>
                        )}
                      </div>
                    )}
                  </div>

                  {confirming && (
                    <div className="mt-4 rounded-xl border border-line bg-canvas p-4">
                      <p className="text-sm text-ink">
                        Deactivate &quot;{category.name}&quot;? It will
                        disappear from the public site, and the services in it
                        will stop showing publicly until you activate it again.
                        Existing bookings are not affected.
                      </p>
                      <div className="mt-4 flex flex-wrap gap-3">
                        <Button
                          variant="danger"
                          loading={busy}
                          onClick={() => changeStatus(category, false)}
                        >
                          Yes, deactivate
                        </Button>
                        <Button
                          variant="secondary"
                          disabled={busy}
                          onClick={() => setConfirmId(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

export default AdminCategories;