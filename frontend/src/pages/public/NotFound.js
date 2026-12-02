import Button from "../../components/common/Button";

function NotFound() {
  return (
    <section className="mx-auto max-w-page px-4 py-16 text-center sm:px-8 sm:py-24">
      <p className="font-heading text-5xl font-extrabold text-brand-600 sm:text-6xl">
        404
      </p>
      <h1 className="mt-4 text-2xl font-extrabold sm:text-3xl">
        Page not found
      </h1>
      <p className="mx-auto mt-4 max-w-md text-ink-muted">
        The page you are looking for does not exist or was moved.
      </p>
      <Button to="/" className="mt-8">
        Go to home
      </Button>
    </section>
  );
}

export default NotFound;