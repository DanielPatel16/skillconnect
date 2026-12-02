import { useCallback, useEffect, useState } from "react";
import { getCategories } from "../../services/publicService";
import { getErrorMessage } from "../../services/api";
import Button from "../../components/common/Button";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import EmptyState from "../../components/common/EmptyState";
import CategoryCard from "../../components/services/CategoryCard";

function Categories() {
  const [categories, setCategories] = useState([]);
  const [status, setStatus] = useState("loading"); // loading | ready | error
  const [errorMessage, setErrorMessage] = useState("");

  const load = useCallback(async () => {
    setStatus("loading");
    try {
      const list = await getCategories();
      setCategories(list);
      setStatus("ready");
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <section className="mx-auto max-w-page px-4 py-10 sm:px-8 sm:py-16">
      <div className="mb-8 sm:mb-10">
        <h1 className="text-3xl font-extrabold sm:text-4xl">Categories</h1>
        <p className="mt-3 max-w-2xl text-base text-ink-soft">
          Choose a category to see the services and providers available in it.
        </p>
      </div>

      {status === "loading" && <Loader label="Loading categories..." />}

      {status === "error" && (
        <ErrorState
          title="Could not load categories"
          message={errorMessage}
          onRetry={load}
        />
      )}

      {status === "ready" && categories.length === 0 && (
        <EmptyState
          title="No categories yet"
          message="Categories will appear here once they are added."
        />
      )}

      {status === "ready" && categories.length > 0 && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
            {categories.map((category) => (
              <CategoryCard key={category._id} category={category} />
            ))}
          </div>

          <div className="mt-10 flex justify-center">
            <Button to="/services" variant="secondary">
              Browse all services
            </Button>
          </div>
        </>
      )}
    </section>
  );
}

export default Categories;