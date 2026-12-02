import Button from "./Button";

function ErrorState({
  title = "Something went wrong",
  message = "Please try again in a moment.",
  onRetry,
}) {
  return (
    <div
      className="flex flex-col items-center rounded-2xl border border-line bg-surface px-4 py-10 text-center sm:px-6 sm:py-14"
      role="alert"
    >
      <div
        className="mb-5 flex h-12 w-12 items-center justify-center rounded-full bg-danger-50 text-danger-600"
        aria-hidden="true"
      >
        <svg
          className="h-6 w-6"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 9v3.75m0 3.75h.008M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
      </div>

      <h3 className="text-lg font-semibold">{title}</h3>
      <p className="mt-2 max-w-sm text-sm text-ink-muted">{message}</p>

      {onRetry && (
        <Button variant="secondary" onClick={onRetry} className="mt-6">
          Try again
        </Button>
      )}
    </div>
  );
}

export default ErrorState;