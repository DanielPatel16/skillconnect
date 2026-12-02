import { useState } from "react";
import { Link } from "react-router-dom";
import Button from "../../components/common/Button";
import Card from "../../components/common/Card";
import Input from "../../components/common/Input";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import useAsync from "../../hooks/useAsync";
import { getErrorMessage } from "../../services/api";
import {
  getMyAvailability,
  updateMyAvailability,
} from "../../services/providerAvailabilityService";
import { formatBookingDate, getTodayString } from "../../utils/bookingUtils";

const DAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];
const MAX_SLOTS_PER_DAY = 6;
const MAX_BLOCKED_DATES = 100;

// Loading function lives outside the component so it stays the same
// between renders (useAsync needs that).
const fetchAvailability = () => getMyAvailability();

let slotCounter = 0;
function makeSlot(startTime = "09:00", endTime = "17:00") {
  slotCounter += 1;
  return { key: `slot-${slotCounter}`, startTime, endTime };
}

function capitalize(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function toMinutes(time) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

// All 7 days always appear. A day the server has no entry for is shown as off.
function buildDays(availability) {
  return DAYS.map((day) => {
    const entry = availability.weeklySchedule.find((item) => item.day === day);
    if (!entry || !entry.isAvailable) {
      return { day, isAvailable: false, slots: [] };
    }
    return {
      day,
      isAvailable: true,
      slots: entry.timeSlots.map((slot) =>
        makeSlot(slot.startTime, slot.endTime)
      ),
    };
  });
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

function AvailabilityEditor({ initial }) {
  const [days, setDays] = useState(() => buildDays(initial));
  const [blocked, setBlocked] = useState(() => [...initial.blockedDates].sort());
  const [newDate, setNewDate] = useState("");
  const [dateError, setDateError] = useState("");
  const [dayErrors, setDayErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState({ type: "", text: "" });

  const clearMessages = (day) => {
    setNotice({ type: "", text: "" });
    if (day) setDayErrors((previous) => ({ ...previous, [day]: "" }));
  };

  const updateDay = (day, change) => {
    setDays((previous) =>
      previous.map((entry) => (entry.day === day ? change(entry) : entry))
    );
    clearMessages(day);
  };

  const toggleDay = (day, checked) => {
    updateDay(day, (entry) => ({
      ...entry,
      isAvailable: checked,
      // Turning a day on gives it a ready-made slot to edit
      slots: checked && entry.slots.length === 0 ? [makeSlot()] : entry.slots,
    }));
  };

  const changeSlot = (day, key, field, value) => {
    updateDay(day, (entry) => ({
      ...entry,
      slots: entry.slots.map((slot) =>
        slot.key === key ? { ...slot, [field]: value } : slot
      ),
    }));
  };

  const addSlot = (day) => {
    updateDay(day, (entry) => {
      if (entry.slots.length >= MAX_SLOTS_PER_DAY) return entry;
      return { ...entry, slots: [...entry.slots, makeSlot("", "")] };
    });
  };

  const removeSlot = (day, key) => {
    updateDay(day, (entry) => ({
      ...entry,
      slots: entry.slots.filter((slot) => slot.key !== key),
    }));
  };

  const addBlockedDate = () => {
    setNotice({ type: "", text: "" });

    if (!newDate) {
      setDateError("Choose a date first.");
      return;
    }
    if (newDate < getTodayString()) {
      setDateError("Choose today or a future date.");
      return;
    }
    if (blocked.includes(newDate)) {
      setDateError("That date is already blocked.");
      return;
    }
    if (blocked.length >= MAX_BLOCKED_DATES) {
      setDateError(`You can block up to ${MAX_BLOCKED_DATES} dates.`);
      return;
    }

    setBlocked((previous) => [...previous, newDate].sort());
    setNewDate("");
    setDateError("");
  };

  const removeBlockedDate = (date) => {
    setBlocked((previous) => previous.filter((item) => item !== date));
    setDateError("");
    setNotice({ type: "", text: "" });
  };

  const validate = () => {
    const found = {};

    days.forEach((entry) => {
      if (!entry.isAvailable) return;

      if (entry.slots.length === 0) {
        found[entry.day] = "Add a time slot, or turn this day off.";
        return;
      }

      if (entry.slots.some((slot) => !slot.startTime || !slot.endTime)) {
        found[entry.day] = "Fill in the start and end time of every slot.";
        return;
      }

      if (
        entry.slots.some(
          (slot) => toMinutes(slot.startTime) >= toMinutes(slot.endTime)
        )
      ) {
        found[entry.day] = "Each start time must be before its end time.";
        return;
      }

      const sorted = [...entry.slots].sort(
        (a, b) => toMinutes(a.startTime) - toMinutes(b.startTime)
      );
      for (let i = 1; i < sorted.length; i += 1) {
        if (toMinutes(sorted[i].startTime) < toMinutes(sorted[i - 1].endTime)) {
          found[entry.day] = "Time slots cannot overlap.";
          break;
        }
      }
    });

    return found;
  };

  const handleSave = async () => {
    setNotice({ type: "", text: "" });

    const found = validate();
    setDayErrors(found);
    if (Object.keys(found).length > 0) {
      setNotice({
        type: "error",
        text: "Please fix the days marked in red, then save again.",
      });
      return;
    }

    const payload = {
      weeklySchedule: days.map((entry) =>
        entry.isAvailable
          ? {
              day: entry.day,
              isAvailable: true,
              timeSlots: entry.slots.map((slot) => ({
                startTime: slot.startTime,
                endTime: slot.endTime,
              })),
            }
          : { day: entry.day, isAvailable: false }
      ),
      blockedDates: blocked,
    };

    setSaving(true);
    try {
      const saved = await updateMyAvailability(payload);
      // Show exactly what the server saved
      setDays(buildDays(saved));
      setBlocked([...saved.blockedDates].sort());
      setNotice({ type: "success", text: "Your availability was saved." });
    } catch (error) {
      setNotice({ type: "error", text: getErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  };

  const hasAnyDay = days.some((entry) => entry.isAvailable);

  return (
    <div className="space-y-6">
      {/* Weekly hours */}
      <Card>
        <h2 className="font-heading text-lg font-bold text-ink">
          Weekly hours
        </h2>
        <p className="mt-1 text-sm text-ink-soft">
          Customers can only book inside these hours. Times are in{" "}
          {initial.timezone}.
        </p>

        {!hasAnyDay && (
          <p className="mt-3 rounded-xl border border-line bg-stone-50 px-4 py-3 text-sm text-ink-soft">
            No days are turned on yet, so customers cannot book you. Turn on the
            days you work and save.
          </p>
        )}

        <div className="mt-4 divide-y divide-line">
          {days.map((entry) => (
            <div key={entry.day} className="py-4 first:pt-0 last:pb-0">
              <label className="flex items-center gap-3 text-sm font-medium text-ink">
                <input
                  type="checkbox"
                  checked={entry.isAvailable}
                  onChange={(event) => toggleDay(entry.day, event.target.checked)}
                  className="h-4 w-4 rounded border-line accent-brand-600"
                />
                {capitalize(entry.day)}
                {!entry.isAvailable && (
                  <span className="text-xs font-normal text-ink-muted">
                    Not available
                  </span>
                )}
              </label>

              {entry.isAvailable && (
                <div className="mt-3 space-y-3 sm:pl-7">
                  {entry.slots.map((slot, index) => (
                    <div
                      key={slot.key}
                      className="grid grid-cols-2 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-center"
                    >
                      <Input
                        type="time"
                        name={`${entry.day}-${slot.key}-start`}
                        value={slot.startTime}
                        onChange={(event) =>
                          changeSlot(
                            entry.day,
                            slot.key,
                            "startTime",
                            event.target.value
                          )
                        }
                        aria-label={`${capitalize(entry.day)} slot ${index + 1} start time`}
                      />
                      <Input
                        type="time"
                        name={`${entry.day}-${slot.key}-end`}
                        value={slot.endTime}
                        onChange={(event) =>
                          changeSlot(
                            entry.day,
                            slot.key,
                            "endTime",
                            event.target.value
                          )
                        }
                        aria-label={`${capitalize(entry.day)} slot ${index + 1} end time`}
                      />
                      <div className="col-span-2 sm:col-span-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => removeSlot(entry.day, slot.key)}
                        >
                          Remove
                        </Button>
                      </div>
                    </div>
                  ))}

                  {dayErrors[entry.day] && (
                    <p className="text-xs text-danger-600" role="alert">
                      {dayErrors[entry.day]}
                    </p>
                  )}

                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={entry.slots.length >= MAX_SLOTS_PER_DAY}
                    onClick={() => addSlot(entry.day)}
                  >
                    Add a time slot
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      </Card>

      {/* Blocked dates */}
      <Card>
        <h2 className="font-heading text-lg font-bold text-ink">
          Blocked dates
        </h2>
        <p className="mt-1 text-sm text-ink-soft">
          Days off, holidays or leave. Customers cannot book these dates.
        </p>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-start">
          <div className="sm:w-56">
            <Input
              type="date"
              name="blockedDate"
              min={getTodayString()}
              value={newDate}
              onChange={(event) => {
                setNewDate(event.target.value);
                setDateError("");
              }}
              error={dateError}
              aria-label="Date to block"
            />
          </div>
          <Button variant="secondary" onClick={addBlockedDate}>
            Block this date
          </Button>
        </div>

        {blocked.length === 0 ? (
          <p className="mt-4 text-sm text-ink-muted">No dates are blocked.</p>
        ) : (
          <ul className="mt-4 flex flex-wrap gap-2">
            {blocked.map((date) => (
              <li
                key={date}
                className="flex items-center gap-1 rounded-full border border-line bg-surface py-1 pl-3 pr-1 text-sm text-ink"
              >
                {formatBookingDate(date)}
                <button
                  type="button"
                  onClick={() => removeBlockedDate(date)}
                  aria-label={`Unblock ${formatBookingDate(date)}`}
                  className="flex h-6 w-6 items-center justify-center rounded-full text-ink-muted hover:bg-stone-100 hover:text-ink"
                >
                  <svg
                    className="h-3.5 w-3.5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M6 6l12 12M18 6L6 18"
                    />
                  </svg>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Save */}
      <div className="space-y-3">
        <Notice notice={notice} />
        <Button loading={saving} onClick={handleSave}>
          Save availability
        </Button>
        <p className="text-xs text-ink-muted">
          To stop all new bookings for a while, turn off "I am available for new
          bookings" in{" "}
          <Link
            to="/provider/profile"
            className="font-medium text-brand-700 hover:underline"
          >
            My profile
          </Link>
          .
        </p>
      </div>
    </div>
  );
}

function ProviderAvailability() {
  const availability = useAsync(fetchAvailability);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          Availability
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          Set the days and hours you can take bookings.
        </p>
      </div>

      {availability.status === "loading" && (
        <Loader label="Loading availability..." />
      )}

      {availability.status === "error" && (
        <ErrorState
          title="Could not load your availability"
          message={availability.error}
          onRetry={availability.reload}
        />
      )}

      {availability.status === "ready" && (
        <AvailabilityEditor initial={availability.data} />
      )}
    </div>
  );
}

export default ProviderAvailability;