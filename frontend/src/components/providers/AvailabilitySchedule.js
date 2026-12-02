import { useEffect, useState } from "react";
import { getProviderAvailability } from "../../services/publicService";
import { getErrorMessage } from "../../services/api";
import Loader from "../common/Loader";
import ErrorState from "../common/ErrorState";
import ProfileSection from "./ProfileSection";
import { formatTime, formatDateOnly } from "../../utils/formatUtils";

const DAYS = [
  ["monday", "Monday"],
  ["tuesday", "Tuesday"],
  ["wednesday", "Wednesday"],
  ["thursday", "Thursday"],
  ["friday", "Friday"],
  ["saturday", "Saturday"],
  ["sunday", "Sunday"],
];

const MAX_BLOCKED_SHOWN = 8;

function AvailabilitySchedule({ providerId }) {
  const [availability, setAvailability] = useState(null);
  const [status, setStatus] = useState("loading"); // loading | ready | error
  const [errorMessage, setErrorMessage] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");

    getProviderAvailability(providerId)
      .then((data) => {
        if (cancelled) return;
        setAvailability(data);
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

  let content = null;

  if (status === "loading") {
    content = <Loader label="Loading availability..." />;
  } else if (status === "error") {
    content = (
      <ErrorState
        title="Could not load availability"
        message={errorMessage}
        onRetry={() => setReloadKey((key) => key + 1)}
      />
    );
  } else if (!availability || availability.weeklySchedule.length === 0) {
    content = (
      <p className="text-sm text-ink-muted">
        This provider has not set a weekly schedule yet.
      </p>
    );
  } else {
    const byDay = {};
    availability.weeklySchedule.forEach((entry) => {
      byDay[entry.day] = entry;
    });

    const blocked = availability.blockedDates || [];
    const shownBlocked = blocked.slice(0, MAX_BLOCKED_SHOWN);
    const hiddenCount = blocked.length - shownBlocked.length;

    content = (
      <>
        <ul className="divide-y divide-line">
          {DAYS.map(([key, label]) => {
            const entry = byDay[key];
            const open =
              entry && entry.isAvailable && entry.timeSlots.length > 0;

            return (
              <li
                key={key}
                className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <span className="text-sm font-medium text-ink">{label}</span>
                <span
                  className={`text-sm ${
                    open ? "text-ink-soft" : "text-ink-muted"
                  }`}
                >
                  {open
                    ? entry.timeSlots
                        .map(
                          (slot) =>
                            `${formatTime(slot.startTime)} – ${formatTime(
                              slot.endTime
                            )}`
                        )
                        .join(", ")
                    : "Not available"}
                </span>
              </li>
            );
          })}
        </ul>

        {shownBlocked.length > 0 && (
          <div className="mt-5">
            <p className="text-sm font-medium text-ink">Unavailable on</p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {shownBlocked.map((date) => (
                <li
                  key={date}
                  className="rounded-full bg-canvas px-3 py-1 text-xs text-ink-soft"
                >
                  {formatDateOnly(date)}
                </li>
              ))}
              {hiddenCount > 0 && (
                <li className="rounded-full bg-canvas px-3 py-1 text-xs text-ink-muted">
                  +{hiddenCount} more
                </li>
              )}
            </ul>
          </div>
        )}

        <p className="mt-5 text-xs text-ink-muted">
          Times are shown in {availability.timezone}.
        </p>
      </>
    );
  }

  return (
    <ProfileSection
      id="availability"
      title="Availability"
      subtitle="The provider's usual weekly hours."
    >
      {content}
    </ProfileSection>
  );
}

export default AvailabilitySchedule;