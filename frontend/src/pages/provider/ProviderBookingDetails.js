import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Button from "../../components/common/Button";
import Card from "../../components/common/Card";
import Input from "../../components/common/Input";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import EmptyState from "../../components/common/EmptyState";
import BookingStatusBadge from "../../components/dashboard/BookingStatusBadge";
import { getErrorMessage } from "../../services/api";
import {
  acceptBooking,
  cancelBookingAsProvider,
  completeBooking,
  getProviderBookingById,
  rejectBooking,
  updateBookingPayment,
} from "../../services/providerBookingService";
import { formatTime } from "../../utils/formatUtils";
import { formatBookingDate, formatAgreedPrice } from "../../utils/bookingUtils";

const PAYMENT_METHODS = [
  { value: "not_decided", label: "Not decided yet" },
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
  { value: "bank_transfer", label: "Bank transfer" },
  { value: "other", label: "Other" },
];

const PAYMENT_STATUSES = [
  { value: "not_recorded", label: "Not recorded" },
  { value: "pending", label: "Payment pending" },
  { value: "paid", label: "Paid" },
  { value: "disputed", label: "Disputed" },
];

function formatDate(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function Row({ label, children }) {
  return (
    <div className="grid gap-1 py-3 sm:grid-cols-[10rem_1fr] sm:gap-4">
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd className="min-w-0 break-words text-sm text-ink">{children}</dd>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <Card>
      <h2 className="font-heading text-lg font-bold text-ink">{title}</h2>
      <dl className="mt-2 divide-y divide-line">{children}</dl>
    </Card>
  );
}

// The provider writes down how the customer pays. It is only a note:
// no money moves through SkillConnect.
function PaymentForm({ booking, onSaved }) {
  const [form, setForm] = useState({
    method: booking.payment.method,
    status: booking.payment.status,
    note: booking.payment.note || "",
  });
  const [noteError, setNoteError] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState({ type: "", text: "" });

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
    if (name === "note") setNoteError("");
    setNotice({ type: "", text: "" });
  };

  const handleSave = async () => {
    setNotice({ type: "", text: "" });

    if (form.note.trim().length > 500) {
      setNoteError("The note can be up to 500 characters.");
      return;
    }

    setSaving(true);
    try {
      const updated = await updateBookingPayment(booking.id, {
        method: form.method,
        status: form.status,
        note: form.note.trim(),
      });
      onSaved(updated);
      setNotice({ type: "success", text: "Payment note saved." });
    } catch (error) {
      setNotice({ type: "error", text: getErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <h2 className="font-heading text-lg font-bold text-ink">Payment note</h2>
      <p className="mt-1 text-sm text-ink-soft">
        Payment is arranged directly with the customer. SkillConnect does not
        process payments, so this is only a note for your own records.
      </p>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Input
          as="select"
          label="How the customer pays"
          name="method"
          value={form.method}
          onChange={handleChange}
        >
          {PAYMENT_METHODS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Input>
        <Input
          as="select"
          label="Payment status"
          name="status"
          value={form.status}
          onChange={handleChange}
        >
          {PAYMENT_STATUSES.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Input>
        <div className="sm:col-span-2">
          <Input
            as="textarea"
            label="Note (optional)"
            name="note"
            value={form.note}
            onChange={handleChange}
            error={noteError}
            maxLength={500}
          />
        </div>
      </div>

      <div className="mt-4 space-y-3">
        {notice.text && (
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
        )}
        <Button variant="secondary" loading={saving} onClick={handleSave}>
          Save payment note
        </Button>
      </div>
    </Card>
  );
}

function ProviderBookingDetails() {
  const { id } = useParams();

  const [booking, setBooking] = useState(null);
  const [status, setStatus] = useState("loading"); // loading | ready | notfound | error
  const [errorMessage, setErrorMessage] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  // Actions
  const [busy, setBusy] = useState(""); // accept | reject | cancel | complete
  const [panel, setPanel] = useState(""); // "" | reject | cancel
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState("");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");

    getProviderBookingById(id)
      .then((data) => {
        if (cancelled) return;
        setBooking(data);
        setStatus("ready");
      })
      .catch((error) => {
        if (cancelled) return;
        if (error.response && error.response.status === 404) {
          setStatus("notfound");
        } else {
          setErrorMessage(getErrorMessage(error));
          setStatus("error");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [id, reloadKey]);

  const closePanel = () => {
    setPanel("");
    setReason("");
    setReasonError("");
  };

  const runAction = async (name, action, successText) => {
    setActionError("");
    setNotice("");
    setBusy(name);
    try {
      const updated = await action();
      setBooking(updated);
      closePanel();
      setNotice(successText);
    } catch (error) {
      // For example: the time is already booked, or the booking has not started
      setActionError(getErrorMessage(error));
    } finally {
      setBusy("");
    }
  };

  const handleAccept = () =>
    runAction("accept", () => acceptBooking(id), "You accepted this booking.");

  const handleComplete = () =>
    runAction(
      "complete",
      () => completeBooking(id),
      "The booking is marked as completed."
    );

  const handleReasonSubmit = () => {
    const text = reason.trim();
    if (text.length < 3 || text.length > 500) {
      setReasonError("Please write a reason between 3 and 500 characters.");
      return;
    }
    setReasonError("");

    if (panel === "reject") {
      runAction(
        "reject",
        () => rejectBooking(id, text),
        "You rejected this request."
      );
    } else {
      runAction(
        "cancel",
        () => cancelBookingAsProvider(id, text),
        "The booking was cancelled."
      );
    }
  };

  if (status === "loading") {
    return <Loader label="Loading booking..." />;
  }

  if (status === "notfound") {
    return (
      <EmptyState
        title="Booking not found"
        message="This booking does not exist or is not for one of your services."
        actionLabel="Back to bookings"
        actionTo="/provider/bookings"
      />
    );
  }

  if (status === "error") {
    return (
      <ErrorState
        title="Could not load this booking"
        message={errorMessage}
        onRetry={() => setReloadKey((key) => key + 1)}
      />
    );
  }

  const location = booking.location;
  const place = [location.city, location.state, location.postalCode]
    .filter(Boolean)
    .join(", ");
  const phoneVisible =
    booking.status === "accepted" || booking.status === "completed";
  const anyBusy = Boolean(busy);

  return (
    <div className="space-y-6">
      <Link
        to="/provider/bookings"
        className="inline-block text-sm text-ink-muted hover:text-brand-700"
      >
        ← Back to bookings
      </Link>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-heading text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            {booking.service.title}
          </h1>
          <p className="mt-1 text-sm text-ink-soft">
            Requested by {booking.customer.name}
          </p>
        </div>
        <div className="flex-none">
          <BookingStatusBadge status={booking.status} />
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-xl bg-success-50 p-3 text-sm text-success-600"
        >
          {notice}
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="rounded-xl bg-danger-50 p-3 text-sm text-danger-600"
        >
          {actionError}
        </div>
      )}

      {booking.status === "rejected" && booking.rejectionReason && (
        <div className="rounded-xl bg-danger-50 p-3 text-sm text-danger-600">
          <p className="font-medium">You rejected this request.</p>
          <p className="mt-1">Reason: {booking.rejectionReason}</p>
        </div>
      )}

      {/* Actions */}
      {booking.status === "pending" && (
        <Card>
          {panel === "" ? (
            <div className="space-y-4">
              <p className="text-sm text-ink-soft">
                The customer is waiting for your answer. Once you accept, this
                time is blocked for other requests.
              </p>
              <div className="flex flex-col gap-3 sm:flex-row">
                <Button
                  variant="accent"
                  loading={busy === "accept"}
                  disabled={anyBusy}
                  onClick={handleAccept}
                >
                  Accept request
                </Button>
                <Button
                  variant="secondary"
                  disabled={anyBusy}
                  onClick={() => {
                    setPanel("reject");
                    setActionError("");
                    setNotice("");
                  }}
                >
                  Reject request
                </Button>
              </div>
            </div>
          ) : null}
        </Card>
      )}

      {booking.status === "accepted" && panel === "" && (
        <Card>
          <div className="space-y-4">
            <p className="text-sm text-ink-soft">
              After the service, mark the booking as completed. This is only
              possible once the start time has passed. If you cannot do it, you
              can cancel with a reason.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button
                variant="accent"
                loading={busy === "complete"}
                disabled={anyBusy}
                onClick={handleComplete}
              >
                Mark as completed
              </Button>
              <Button
                variant="secondary"
                disabled={anyBusy}
                onClick={() => {
                  setPanel("cancel");
                  setActionError("");
                  setNotice("");
                }}
              >
                Cancel booking
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Reason panel (reject or cancel) */}
      {panel !== "" && (
        <Card>
          <div className="space-y-4">
            <h2 className="font-heading text-lg font-bold text-ink">
              {panel === "reject" ? "Reject this request?" : "Cancel this booking?"}
            </h2>
            <p className="text-sm text-ink-soft">
              The customer will see your reason.
            </p>

            <Input
              as="textarea"
              label="Reason"
              name="reason"
              value={reason}
              onChange={(event) => {
                setReason(event.target.value);
                setReasonError("");
              }}
              error={reasonError}
              maxLength={500}
            />

            <div className="flex flex-col gap-3 sm:flex-row">
              <Button
                variant="danger"
                loading={busy === "reject" || busy === "cancel"}
                disabled={anyBusy}
                onClick={handleReasonSubmit}
              >
                {panel === "reject" ? "Yes, reject" : "Yes, cancel booking"}
              </Button>
              <Button
                variant="secondary"
                disabled={anyBusy}
                onClick={() => {
                  closePanel();
                  setActionError("");
                }}
              >
                Go back
              </Button>
            </div>
          </div>
        </Card>
      )}

      <Section title="When and where">
        <Row label="Date">{formatBookingDate(booking.date)}</Row>
        <Row label="Time">
          {formatTime(booking.startTime)} – {formatTime(booking.endTime)}
        </Row>
        <Row label="Address">
          {location.address}
          {place && <span className="block text-ink-soft">{place}</span>}
        </Row>
      </Section>

      <Section title="Customer and price">
        <Row label="Customer">{booking.customer.name}</Row>
        <Row label="Phone">
          {phoneVisible ? (
            booking.customer.phone || (
              <span className="text-ink-muted">Not provided</span>
            )
          ) : (
            <span className="text-ink-muted">
              Shown after you accept the request.
            </span>
          )}
        </Row>
        <Row label="Price">{formatAgreedPrice(booking.agreedPrice)}</Row>
      </Section>

      {booking.details && (
        <Section title="Message from the customer">
          <Row label="Details">
            <span className="whitespace-pre-line">{booking.details}</span>
          </Row>
        </Section>
      )}

      {phoneVisible && (
        <PaymentForm key={booking.id} booking={booking} onSaved={setBooking} />
      )}

      <Section title="Progress">
        <Row label="Requested on">{formatDate(booking.createdAt)}</Row>
        {booking.respondedAt && (
          <Row label="You replied">{formatDate(booking.respondedAt)}</Row>
        )}
        {booking.completedAt && (
          <Row label="Completed on">{formatDate(booking.completedAt)}</Row>
        )}
        {booking.status === "cancelled" && (
          <>
            <Row label="Cancelled on">
              {formatDate(booking.cancellation.cancelledAt)}
            </Row>
            <Row label="Cancelled by">
              {booking.cancellation.cancelledByRole === "customer"
                ? "The customer"
                : "You"}
            </Row>
            {booking.cancellation.reason && (
              <Row label="Reason">{booking.cancellation.reason}</Row>
            )}
          </>
        )}
      </Section>
    </div>
  );
}

export default ProviderBookingDetails;