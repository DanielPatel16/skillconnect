import { useCallback, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Button from "../../components/common/Button";
import Card from "../../components/common/Card";
import Input from "../../components/common/Input";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import useAsync from "../../hooks/useAsync";
import { getErrorMessage } from "../../services/api";
import {
  createAdminCategory,
  getAdminCategories,
  updateAdminCategory,
} from "../../services/adminService";

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// The form itself. It is only shown once the category (for edit) is loaded,
// so the starting values can go straight into useState.
function CategoryFormFields({ category }) {
  const isEdit = Boolean(category);
  const navigate = useNavigate();

  const [name, setName] = useState(category?.name || "");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState(category?.description || "");
  const [displayOrder, setDisplayOrder] = useState(
    String(category?.displayOrder ?? 0)
  );
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  // Same rules as the server. Returns the problems and the clean values.
  const validate = () => {
    const found = {};
    const cleanName = name.trim();
    const cleanSlug = slug.trim().toLowerCase();
    const cleanDescription = description.trim();
    const orderText = displayOrder.trim();

    if (cleanName.length < 2 || cleanName.length > 80) {
      found.name = "Name must be between 2 and 80 characters.";
    }

    if (!isEdit && cleanSlug) {
      if (cleanSlug.length > 80 || !SLUG_PATTERN.test(cleanSlug)) {
        found.slug =
          "Use only lowercase letters, numbers and single hyphens (for example home-cleaning).";
      }
    }

    if (cleanDescription.length > 500) {
      found.description = "Description cannot exceed 500 characters.";
    }

    let orderNumber = 0;
    if (orderText !== "") {
      if (!/^\d+$/.test(orderText) || Number(orderText) > 9999) {
        found.displayOrder = "Use a whole number from 0 to 9999.";
      } else {
        orderNumber = Number(orderText);
      }
    }

    return {
      found,
      values: {
        name: cleanName,
        slug: cleanSlug,
        description: cleanDescription,
        displayOrder: orderNumber,
      },
    };
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError("");

    const { found, values } = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);

    try {
      if (isEdit) {
        // Only send what changed. The slug is never sent on edit.
        const changes = {};
        if (values.name !== category.name) changes.name = values.name;
        if (values.description !== (category.description || "")) {
          changes.description = values.description;
        }
        if (values.displayOrder !== category.displayOrder) {
          changes.displayOrder = values.displayOrder;
        }

        if (Object.keys(changes).length === 0) {
          setFormError("You have not changed anything.");
          setSaving(false);
          return;
        }

        await updateAdminCategory(category._id, changes);
        navigate("/admin/categories", {
          state: { notice: `"${values.name}" was updated.` },
        });
      } else {
        const payload = {
          name: values.name,
          description: values.description,
          displayOrder: values.displayOrder,
        };
        if (values.slug) payload.slug = values.slug;

        await createAdminCategory(payload);
        navigate("/admin/categories", {
          state: { notice: `"${values.name}" was created.` },
        });
      }
    } catch (error) {
      setFormError(getErrorMessage(error));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {formError && (
        <p
          role="alert"
          className="rounded-xl border border-danger-600/20 bg-danger-50 p-3 text-sm text-danger-600"
        >
          {formError}
        </p>
      )}

      <Input
        label="Name"
        name="name"
        value={name}
        maxLength={80}
        error={errors.name}
        onChange={(event) => setName(event.target.value)}
      />

      {isEdit ? (
        <div>
          <p className="mb-1.5 text-sm font-medium text-ink">Slug</p>
          <p className="break-all rounded-xl border border-line bg-canvas px-4 py-3 text-sm text-ink-soft">
            {category.slug}
          </p>
          <p className="mt-1.5 text-xs text-ink-muted">
            The slug never changes, so links to this category keep working.
          </p>
        </div>
      ) : (
        <Input
          label="Slug (optional)"
          name="slug"
          value={slug}
          maxLength={80}
          placeholder="Made from the name if left empty"
          hint="Used in the web address, for example home-cleaning. It cannot be changed later."
          error={errors.slug}
          onChange={(event) => setSlug(event.target.value)}
        />
      )}

      <Input
        label="Description (optional)"
        name="description"
        as="textarea"
        value={description}
        maxLength={500}
        hint={`${description.length}/500 characters`}
        error={errors.description}
        onChange={(event) => setDescription(event.target.value)}
      />

      <Input
        label="Display order"
        name="displayOrder"
        type="number"
        inputMode="numeric"
        min={0}
        max={9999}
        value={displayOrder}
        hint="Smaller numbers come first on the site. Categories with the same number are sorted by name."
        error={errors.displayOrder}
        onChange={(event) => setDisplayOrder(event.target.value)}
      />

      <div className="flex flex-wrap gap-3 pt-1">
        <Button type="submit" loading={saving}>
          {isEdit ? "Save changes" : "Create category"}
        </Button>
        <Button to="/admin/categories" variant="secondary">
          Cancel
        </Button>
      </div>
    </form>
  );
}

function AdminCategoryForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);

  // There is no "get one category" admin route, so for edit the full list is
  // loaded and the right one is picked out. Create has nothing to load.
  const load = useCallback(
    () => (isEdit ? getAdminCategories() : Promise.resolve(null)),
    [isEdit]
  );
  const result = useAsync(load);

  const category =
    isEdit && result.data
      ? result.data.find((item) => item._id === id) || null
      : null;

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/admin/categories"
          className="text-sm font-medium text-brand-600 hover:text-brand-700"
        >
          &larr; Back to categories
        </Link>
      </div>

      <h1 className="font-heading text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
        {isEdit ? "Edit category" : "Add category"}
      </h1>

      {result.status === "loading" && <Loader label="Loading category..." />}

      {result.status === "error" && (
        <ErrorState
          title="Could not load this category"
          message={result.error}
          onRetry={result.reload}
        />
      )}

      {result.status === "ready" && isEdit && !category && (
        <ErrorState
          title="Category not found"
          message="It may have been removed. Go back to the list and try again."
        />
      )}

      {result.status === "ready" && (!isEdit || category) && (
        <Card>
          <CategoryFormFields key={id || "new"} category={category} />
        </Card>
      )}
    </div>
  );
}

export default AdminCategoryForm;