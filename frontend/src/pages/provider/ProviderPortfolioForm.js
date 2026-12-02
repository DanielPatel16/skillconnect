import { useCallback, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Button from "../../components/common/Button";
import Card from "../../components/common/Card";
import Input from "../../components/common/Input";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import useAsync from "../../hooks/useAsync";
import { fileUrl, getErrorMessage } from "../../services/api";
import {
  addPortfolioImages,
  createPortfolioItem,
  getMyPortfolioItem,
  removePortfolioImage,
  updatePortfolioItem,
} from "../../services/providerPortfolioService";
import { getTodayString } from "../../utils/bookingUtils";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const ALLOWED_EXTENSION = /\.(jpe?g|png|webp)$/i;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_PER_REQUEST = 5;
const MAX_IMAGES_PER_ITEM = 10;

function isAllowed(file) {
  if (ALLOWED_TYPES.includes(file.type)) return true;
  return !file.type && ALLOWED_EXTENSION.test(file.name);
}

function formatSize(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Adds the newly chosen files to the current list and reports the last problem.
function mergeFiles(current, incoming, maxFiles) {
  const next = [...current];
  let problem = "";

  for (const file of incoming) {
    if (!isAllowed(file)) {
      problem = `"${file.name}" is not a JPG, PNG or WebP image.`;
      continue;
    }
    if (file.size > MAX_FILE_BYTES) {
      problem = `"${file.name}" is bigger than 5 MB.`;
      continue;
    }
    if (next.length >= maxFiles) {
      problem = `You can add up to ${maxFiles} images at a time.`;
      break;
    }
    next.push(file);
  }

  return { files: next, problem };
}

function Notice({ notice }) {
  if (!notice.text) return null;
  return (
    <p
      role={notice.type === "error" ? "alert" : "status"}
      className={[
        "rounded-xl border px-4 py-3 text-sm",
        notice.type === "error"
          ? "border-danger-600/30 bg-danger-50 text-danger-600"
          : "border-success-600/30 bg-success-50 text-success-600",
      ].join(" ")}
    >
      {notice.text}
    </p>
  );
}

// Choose pictures from the device. Shows the chosen files with a Remove button.
function FilePicker({ id, files, maxFiles, onChange, error, disabled }) {
  const [problem, setProblem] = useState("");

  const handlePick = (event) => {
    const incoming = Array.from(event.target.files || []);
    // Reset so the same file can be chosen again later
    event.target.value = "";
    const result = mergeFiles(files, incoming, maxFiles);
    setProblem(result.problem);
    onChange(result.files);
  };

  const removeAt = (index) => {
    setProblem("");
    onChange(files.filter((_, position) => position !== index));
  };

  const message = error || problem;

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
        Images
      </label>
      <input
        id={id}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        disabled={disabled}
        onChange={handlePick}
        className="block w-full text-sm text-ink-soft file:mr-4 file:cursor-pointer file:rounded-full file:border-0 file:bg-stone-100 file:px-4 file:py-2 file:text-sm file:font-medium file:text-ink hover:file:bg-stone-200"
      />
      <p className="mt-1.5 text-xs text-ink-muted">
        JPG, PNG or WebP, up to 5 MB each, up to {maxFiles} at a time.
      </p>

      {message && (
        <p className="mt-1.5 text-xs text-danger-600" role="alert">
          {message}
        </p>
      )}

      {files.length > 0 && (
        <ul className="mt-3 space-y-2">
          {files.map((file, index) => (
            <li
              key={`${file.name}-${index}`}
              className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2 text-sm"
            >
              <span className="min-w-0 truncate text-ink">
                {file.name}{" "}
                <span className="text-xs text-ink-muted">
                  ({formatSize(file.size)})
                </span>
              </span>
              <Button
                variant="ghost"
                size="sm"
                disabled={disabled}
                onClick={() => removeAt(index)}
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ---------- Add a new item ----------

function CreateForm() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title: "",
    description: "",
    projectDate: "",
  });
  const [files, setFiles] = useState([]);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
    setErrors((previous) => ({ ...previous, [name]: "" }));
    setSaveError("");
  };

  const handleFiles = (nextFiles) => {
    setFiles(nextFiles);
    setErrors((previous) => ({ ...previous, files: "" }));
    setSaveError("");
  };

  const validate = () => {
    const found = {};
    const title = form.title.trim();
    if (title.length < 3 || title.length > 120) {
      found.title = "Title must be between 3 and 120 characters.";
    }
    if (form.description.trim().length > 1000) {
      found.description = "Description can be up to 1000 characters.";
    }
    if (form.projectDate && form.projectDate > getTodayString()) {
      found.projectDate = "Project date cannot be in the future.";
    }
    if (files.length === 0) {
      found.files = "Please add at least one image.";
    }
    return found;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaveError("");

    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const data = new FormData();
    data.append("title", form.title.trim());
    if (form.description.trim()) {
      data.append("description", form.description.trim());
    }
    if (form.projectDate) {
      data.append("projectDate", form.projectDate);
    }
    files.forEach((file) => data.append("images", file));

    setSaving(true);
    try {
      await createPortfolioItem(data);
      navigate("/provider/portfolio");
    } catch (error) {
      setSaveError(getErrorMessage(error));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      <Card>
        <h2 className="font-heading text-lg font-bold text-ink">Details</h2>
        <div className="mt-4 space-y-4">
          <Input
            label="Title"
            name="title"
            value={form.title}
            onChange={handleChange}
            error={errors.title}
            hint="For example: Kitchen wiring for a new flat"
          />
          <Input
            as="textarea"
            label="Description (optional)"
            name="description"
            value={form.description}
            onChange={handleChange}
            error={errors.description}
            hint={`Up to 1000 characters. (${form.description.trim().length}/1000)`}
          />
          <Input
            label="Project date (optional)"
            name="projectDate"
            type="date"
            max={getTodayString()}
            value={form.projectDate}
            onChange={handleChange}
            error={errors.projectDate}
          />
        </div>
      </Card>

      <Card>
        <h2 className="font-heading text-lg font-bold text-ink">Images</h2>
        <div className="mt-4">
          <FilePicker
            id="new-images"
            files={files}
            maxFiles={MAX_PER_REQUEST}
            onChange={handleFiles}
            error={errors.files}
            disabled={saving}
          />
          <p className="mt-3 text-xs text-ink-muted">
            You can add more images (up to {MAX_IMAGES_PER_ITEM} in total) after
            the item is created.
          </p>
        </div>
      </Card>

      <div className="space-y-3">
        {saveError && <Notice notice={{ type: "error", text: saveError }} />}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" loading={saving}>
            Create item
          </Button>
          <Button to="/provider/portfolio" variant="secondary">
            Cancel
          </Button>
        </div>
      </div>
    </form>
  );
}

// ---------- Edit an existing item ----------

function EditView({ initial }) {
  const [item, setItem] = useState(initial);

  // Details form
  const [form, setForm] = useState(() => ({
    title: initial.title || "",
    description: initial.description || "",
    projectDate: initial.projectDate || "",
    isVisible: initial.isVisible !== false,
  }));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState({ type: "", text: "" });

  // Images
  const [newFiles, setNewFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [confirmImageId, setConfirmImageId] = useState("");
  const [busyImageId, setBusyImageId] = useState("");
  const [imageNotice, setImageNotice] = useState({ type: "", text: "" });

  const remaining = MAX_IMAGES_PER_ITEM - item.images.length;
  const maxNew = Math.min(MAX_PER_REQUEST, remaining);
  const imageBusy = uploading || Boolean(busyImageId);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
    setErrors((previous) => ({ ...previous, [name]: "" }));
    setNotice({ type: "", text: "" });
  };

  const handleVisible = (event) => {
    setForm((previous) => ({ ...previous, isVisible: event.target.checked }));
    setNotice({ type: "", text: "" });
  };

  const validate = () => {
    const found = {};
    const title = form.title.trim();
    if (title.length < 3 || title.length > 120) {
      found.title = "Title must be between 3 and 120 characters.";
    }
    if (form.description.trim().length > 1000) {
      found.description = "Description can be up to 1000 characters.";
    }
    if (form.projectDate && form.projectDate > getTodayString()) {
      found.projectDate = "Project date cannot be in the future.";
    }
    return found;
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setNotice({ type: "", text: "" });

    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      const updated = await updatePortfolioItem(item.id, {
        title: form.title.trim(),
        description: form.description.trim(),
        // An empty date clears the date on the server
        projectDate: form.projectDate || null,
        isVisible: form.isVisible,
      });
      setItem(updated);
      setNotice({ type: "success", text: "Your changes were saved." });
    } catch (error) {
      setNotice({ type: "error", text: getErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  };

  const handleUpload = async () => {
    setImageNotice({ type: "", text: "" });
    if (newFiles.length === 0) {
      setImageNotice({ type: "error", text: "Choose at least one image first." });
      return;
    }

    const data = new FormData();
    newFiles.forEach((file) => data.append("images", file));

    setUploading(true);
    try {
      const updated = await addPortfolioImages(item.id, data);
      setItem(updated);
      setNewFiles([]);
      setImageNotice({ type: "success", text: "Images added." });
    } catch (error) {
      setImageNotice({ type: "error", text: getErrorMessage(error) });
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveImage = async (image) => {
    setImageNotice({ type: "", text: "" });
    setBusyImageId(image.id);
    try {
      const updated = await removePortfolioImage(item.id, image.id);
      setItem(updated);
      setConfirmImageId("");
      setImageNotice({ type: "success", text: "Image removed." });
    } catch (error) {
      setImageNotice({ type: "error", text: getErrorMessage(error) });
    } finally {
      setBusyImageId("");
    }
  };

  return (
    <div className="space-y-6">
      {/* Details */}
      <form onSubmit={handleSave} className="space-y-6" noValidate>
        <Card>
          <h2 className="font-heading text-lg font-bold text-ink">Details</h2>
          <div className="mt-4 space-y-4">
            <Input
              label="Title"
              name="title"
              value={form.title}
              onChange={handleChange}
              error={errors.title}
            />
            <Input
              as="textarea"
              label="Description (optional)"
              name="description"
              value={form.description}
              onChange={handleChange}
              error={errors.description}
              hint={`Up to 1000 characters. (${form.description.trim().length}/1000)`}
            />
            <Input
              label="Project date (optional)"
              name="projectDate"
              type="date"
              max={getTodayString()}
              value={form.projectDate}
              onChange={handleChange}
              error={errors.projectDate}
            />
            <label className="flex items-start gap-3 text-sm text-ink">
              <input
                type="checkbox"
                checked={form.isVisible}
                onChange={handleVisible}
                className="mt-0.5 h-4 w-4 rounded border-line accent-brand-600"
              />
              <span>
                Show this item on my public profile.
                <span className="mt-1 block text-xs text-ink-muted">
                  If this is off, only you can see it.
                </span>
              </span>
            </label>
          </div>
        </Card>

        <div className="space-y-3">
          <Notice notice={notice} />
          <div className="flex flex-wrap gap-3">
            <Button type="submit" loading={saving}>
              Save changes
            </Button>
            <Button to="/provider/portfolio" variant="secondary">
              Back to portfolio
            </Button>
          </div>
        </div>
      </form>

      {/* Images */}
      <Card>
        <h2 className="font-heading text-lg font-bold text-ink">Images</h2>
        <p className="mt-1 text-sm text-ink-soft">
          {item.images.length} of {MAX_IMAGES_PER_ITEM} images. The first image
          is the cover.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {item.images.map((image) => (
            <div
              key={image.id}
              className="overflow-hidden rounded-xl border border-line"
            >
              <div className="aspect-[4/3] bg-stone-100">
                <img
                  src={fileUrl(image.url)}
                  alt={item.title}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="p-2">
                {confirmImageId === image.id ? (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="danger"
                      size="sm"
                      loading={busyImageId === image.id}
                      disabled={imageBusy}
                      onClick={() => handleRemoveImage(image)}
                    >
                      Remove
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={imageBusy}
                      onClick={() => setConfirmImageId("")}
                    >
                      Keep
                    </Button>
                  </div>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={imageBusy || item.images.length <= 1}
                    onClick={() => setConfirmImageId(image.id)}
                  >
                    Remove
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>

        {item.images.length <= 1 && (
          <p className="mt-3 text-xs text-ink-muted">
            The last image cannot be removed. To remove everything, delete the
            whole item from the portfolio list.
          </p>
        )}

        <div className="mt-6 space-y-3 border-t border-line pt-5">
          {remaining <= 0 ? (
            <p className="text-sm text-ink-soft">
              This item has the maximum of {MAX_IMAGES_PER_ITEM} images. Remove
              one to add another.
            </p>
          ) : (
            <>
              <FilePicker
                id="more-images"
                files={newFiles}
                maxFiles={maxNew}
                onChange={setNewFiles}
                disabled={imageBusy}
              />
              <Button
                variant="secondary"
                loading={uploading}
                disabled={imageBusy || newFiles.length === 0}
                onClick={handleUpload}
              >
                Upload images
              </Button>
            </>
          )}
          <Notice notice={imageNotice} />
        </div>
      </Card>
    </div>
  );
}

function ProviderPortfolioForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);

  // In "add" mode there is nothing to load, so this resolves to null
  const fetchItem = useCallback(
    () => (id ? getMyPortfolioItem(id) : Promise.resolve(null)),
    [id]
  );
  const item = useAsync(fetchItem);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          {isEdit ? "Edit portfolio item" : "Add a portfolio item"}
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          {isEdit
            ? "Change the details or manage the images of this item."
            : "Add pictures of your work with a short title."}
        </p>
      </div>

      {!isEdit && <CreateForm />}

      {isEdit && item.status === "loading" && <Loader label="Loading..." />}

      {isEdit && item.status === "error" && (
        <ErrorState
          title="Could not load this item"
          message={item.error}
          onRetry={item.reload}
        />
      )}

      {isEdit && item.status === "ready" && (
        <EditView key={id} initial={item.data} />
      )}
    </div>
  );
}

export default ProviderPortfolioForm;