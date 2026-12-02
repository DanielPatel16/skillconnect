import { useCallback, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Button from "../../components/common/Button";
import Card from "../../components/common/Card";
import Input from "../../components/common/Input";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import ContactStatusBadge from "../../components/admin/ContactStatusBadge";
import useAsync from "../../hooks/useAsync";
import { getErrorMessage } from "../../services/api";
import {
  getAdminContactMessageById,
  updateAdminContactMessage,
} from "../../services/adminService";
import {
  CONTACT_STATUS_LABELS,
  formatAdminDateTime,
} from "../../utils/adminUtils";

const MAX_NOTE = 1000;
const STATUS_VALUES = Object.keys(CONTACT_STATUS_LABELS);

// The status and note form. It is only shown once the message is loaded,
// so the starting values can go straight into useState.
function MessageEditor({ message, onSaved }) {
  const [status, setStatus] = useState(message.status);
  const [note, setNote] = useState(message.adminNote || "");
  const [noteError, setNoteError] = useState("");
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const handleSave = async (event) => {
    event.preventDefault();
    setActionError("");
    setSuccessMessage("");

    const cleanNote = note.trim();
    if (cleanNote.length > MAX_NOTE) {
      setNoteError(`The note cannot be longer than ${MAX_NOTE} characters.`);
      return;
    }
    setNoteError("");

    // Only send what changed (the server needs at least one field).
    const changes = {};
    if (status !== message.status) changes.status = status;
    if (cleanNote !== (message.adminNote || "")) changes.adminNote = cleanNote;

    if (Object.keys(changes).length === 0) {
      setActionError("You have not changed anything.");
      return;
    }

    setSaving(true);

    try {
      const saved = await updateAdminContactMessage(message.id, changes);
      onSaved(saved);
      setNote(saved.adminNote || "");
      setSuccessMessage("Saved.");
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} noValidate className="mt-3 space-y-4">
      {successMessage && (
        <p
          role="status"
          className="rounded-xl border border-success-600/20 bg-success-50 p-3 text-sm text-success-600"
        >
          {successMessage}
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

      <Input
        label="Status"
        name="status"
        as="select"
        value={status}
        disabled={saving}
        onChange={(event) => setStatus(event.target.value)}
      >
        {STATUS_VALUES.map((value) => (
          <option key={value} value={value}>
            {CONTACT_STATUS_LABELS[value]}
          </option>
        ))}
      </Input>

      <Input
        label="Private note"
        name="adminNote"
        as="textarea"
        value={note}
        maxLength={MAX_NOTE}
        disabled={saving}
        placeholder="For example: replied by email on 24 Nov."
        hint={`Only admins can see this note. ${note.length}/${MAX_NOTE} characters`}
        error={noteError}
        onChange={(event) => {
          setNote(event.target.value);
          if (noteError) setNoteError("");
        }}
      />

      <Button type="submit" loading={saving}>
        Save changes
      </Button>
    </form>
  );
}

function AdminContactMessageDetails() {
  const { id } = useParams();

  const fetchMessage = useCallback(() => getAdminContactMessageById(id), [id]);
  const detail = useAsync(fetchMessage);

  // After a save, the updated message from the server is kept here.
  // The key on the page (see AppRoutes) resets this when another message opens.
  const [saved, setSaved] = useState(null);

  const message = saved || detail.data;

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/admin/messages"
          className="text-sm font-medium text-brand-600 hover:text-brand-700"
        >
          &larr; Back to messages
        </Link>
      </div>

      {detail.status === "loading" && <Loader label="Loading message..." />}

      {detail.status === "error" && (
        <ErrorState
          title="Could not load this message"
          message={detail.error}
          onRetry={detail.reload}
        />
      )}

      {detail.status === "ready" && message && (
        <>
          <div>
            <h1 className="break-words font-heading text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              {message.subject}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <ContactStatusBadge status={message.status} />
              <span className="text-sm text-ink-muted">
                Received {formatAdminDateTime(message.createdAt)}
              </span>
            </div>
          </div>

          <Card>
            <h2 className="font-heading text-base font-bold text-ink">
              From
            </h2>
            <p className="mt-2 text-sm font-medium text-ink">{message.name}</p>
            <p className="break-all text-sm text-ink-soft">{message.email}</p>

            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
              <a
                href={`mailto:${message.email}?subject=${encodeURIComponent(
                  `Re: ${message.subject}`
                )}`}
                className="text-sm font-medium text-brand-600 hover:text-brand-700"
              >
                Reply by email &rarr;
              </a>
              {message.sender ? (
                <Link
                  to={`/admin/users/${message.sender}`}
                  className="text-sm font-medium text-brand-600 hover:text-brand-700"
                >
                  View their account &rarr;
                </Link>
              ) : null}
            </div>
            {message.sender ? null : (
              <p className="mt-3 text-xs text-ink-muted">
                This person was not logged in when they wrote.
              </p>
            )}
          </Card>

          <Card>
            <h2 className="font-heading text-base font-bold text-ink">
              Message
            </h2>
            <p className="mt-2 whitespace-pre-wrap break-words text-sm text-ink-soft">
              {message.message}
            </p>
          </Card>

          <Card>
            <h2 className="font-heading text-base font-bold text-ink">
              Your follow-up
            </h2>
            <p className="mt-2 text-sm text-ink-soft">
              SkillConnect has no inbox. Reply from your own email, then record
              what happened here.
            </p>
            <MessageEditor message={message} onSaved={setSaved} />
          </Card>
        </>
      )}
    </div>
  );
}

export default AdminContactMessageDetails;