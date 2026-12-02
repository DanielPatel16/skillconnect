import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { becomeProvider } from "../../services/providerService";
import { getErrorMessage } from "../../services/api";
import { getDashboardPath } from "../../utils/roleUtils";
import Button from "../../components/common/Button";
import Card from "../../components/common/Card";
import Loader from "../../components/common/Loader";

const benefits = [
  {
    title: "Show your skills",
    text: "Build a profile with your experience, portfolio and the areas you work in.",
  },
  {
    title: "Set your own terms",
    text: "List your services with your own prices and choose the hours you are free.",
  },
  {
    title: "Get booking requests",
    text: "Customers send you requests, and you accept the ones that suit you.",
  },
];

const steps = [
  "Create your provider account.",
  "Complete your profile and add your services.",
  "Set your weekly availability.",
  "Accept booking requests and agree on payment directly with customers.",
];

function BecomeProvider() {
  const { user, loading } = useAuth();

  const [understood, setUnderstood] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleBecome = async () => {
    if (!understood || submitting) return;

    setSubmitting(true);
    setError("");
    try {
      await becomeProvider();
      // A full page load makes the app read the new role from the server
      window.location.assign(getDashboardPath("provider"));
    } catch (err) {
      setError(getErrorMessage(err));
      setSubmitting(false);
    }
  };

  let action = null;

  if (loading) {
    action = <Loader label="Checking your account..." />;
  } else if (!user) {
    action = (
      <div className="space-y-4 text-center">
        <p className="text-sm leading-relaxed text-ink-soft">
          Create a free account and choose <strong>provider</strong> when you
          register. Already have an account? Log in first.
        </p>
        <div className="mx-auto flex max-w-sm flex-col gap-3 sm:max-w-none sm:flex-row sm:justify-center">
          <Button to="/register" size="lg" className="w-full sm:w-auto">
            Create an account
          </Button>
          <Button
            to="/login"
            variant="secondary"
            size="lg"
            className="w-full sm:w-auto"
          >
            Log in
          </Button>
        </div>
      </div>
    );
  } else if (user.role === "customer") {
    action = (
      <div className="space-y-5">
        <div className="rounded-xl bg-canvas p-4 text-sm leading-relaxed text-ink-soft">
          <p className="font-semibold text-ink">Before you continue</p>
          <p className="mt-2">
            Your account will become a <strong>provider account</strong>. It
            will no longer be able to use customer pages such as making
            bookings or saving favorites. There is currently no way to switch
            back. If you want to do both, use a separate account for each.
          </p>
        </div>

        <label className="flex cursor-pointer items-start gap-3 text-sm text-ink">
          <input
            type="checkbox"
            checked={understood}
            onChange={(event) => setUnderstood(event.target.checked)}
            className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600"
          />
          <span>I understand and want to become a provider.</span>
        </label>

        {error && (
          <p
            role="alert"
            className="rounded-xl bg-danger-50 p-3 text-sm text-danger-600"
          >
            {error}
          </p>
        )}

        <Button
          size="lg"
          onClick={handleBecome}
          loading={submitting}
          disabled={!understood || submitting}
          className="w-full sm:w-auto"
        >
          Become a provider
        </Button>
      </div>
    );
  } else if (user.role === "provider") {
    action = (
      <div className="space-y-4 text-center">
        <p className="text-sm leading-relaxed text-ink-soft">
          You are already a provider. Go to your dashboard to manage your
          profile and services.
        </p>
        <div className="flex justify-center">
          <Button to={getDashboardPath("provider")} size="lg">
            Go to my dashboard
          </Button>
        </div>
      </div>
    );
  } else {
    action = (
      <p className="text-center text-sm leading-relaxed text-ink-soft">
        Administrator accounts cannot become providers.
      </p>
    );
  }

  return (
    <>
      <section className="mx-auto max-w-page px-4 pb-10 pt-12 text-center sm:px-8 sm:pb-14 sm:pt-20">
        <p className="mx-auto inline-flex rounded-full border border-line bg-surface px-4 py-1.5 text-xs font-medium text-ink-soft">
          For skilled people
        </p>
        <h1 className="mx-auto mt-6 max-w-3xl text-3xl font-extrabold leading-tight sm:text-5xl">
          Turn your skills into <span className="text-brand-600">income</span>
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-ink-soft sm:text-lg">
          Anyone can become a provider on SkillConnect. No invitation is
          needed, whether you work on your own or run a business.
        </p>
      </section>

      <section className="mx-auto max-w-page px-4 pb-12 sm:px-8 sm:pb-16">
        <div className="grid gap-4 sm:gap-5 md:grid-cols-3">
          {benefits.map((benefit) => (
            <Card key={benefit.title}>
              <h2 className="text-lg font-semibold">{benefit.title}</h2>
              <p className="mt-3 text-sm leading-relaxed text-ink-muted">
                {benefit.text}
              </p>
            </Card>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-page px-4 pb-12 sm:px-8 sm:pb-16">
        <div className="rounded-2xl border border-line bg-surface p-6 shadow-soft sm:p-10">
          <h2 className="text-2xl font-bold">How it works</h2>
          <ol className="mt-5 space-y-4">
            {steps.map((step, index) => (
              <li key={step} className="flex items-start gap-4">
                <span
                  aria-hidden="true"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-semibold text-brand-700"
                >
                  {index + 1}
                </span>
                <span className="pt-1 text-sm leading-relaxed text-ink-soft sm:text-base">
                  {step}
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-6 border-t border-line pt-5 text-sm leading-relaxed text-ink-muted">
            Payments are arranged directly between you and your customers.
            SkillConnect does not take payments or fees through the website.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-2xl px-4 pb-16 sm:px-8 sm:pb-24">
        <div className="rounded-2xl border border-line bg-surface p-6 shadow-soft sm:p-8">
          <h2 className="mb-5 text-center text-xl font-semibold">
            Get started
          </h2>
          {action}
        </div>
      </section>
    </>
  );
}

export default BecomeProvider;