import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { sendContactMessage } from "../../services/contactService";
import { getErrorMessage } from "../../services/api";
import Button from "../../components/common/Button";

const LIMITS = {
  name: [2, 100],
  subject: [3, 150],
  message: [10, 3000],
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const fieldClass =
  "mt-1.5 w-full rounded-xl border border-line bg-surface px-4 py-2.5 text-base text-ink placeholder:text-ink-muted focus:border-brand-500 sm:text-sm";
const labelClass = "block text-sm font-medium text-ink";
const errorClass = "mt-1.5 text-xs text-danger-600";

const topics = [
  "Questions about using SkillConnect",
  "Help with your account or a booking",
  "Questions about provider verification",
  "Reporting a problem or giving feedback",
];

// Returns an object of error messages (empty when everything is fine)
function validate(values) {
  const errors = {};

  const name = values.name.trim();
  if (name.length < LIMITS.name[0] || name.length > LIMITS.name[1]) {
    errors.name = `Name must be between ${LIMITS.name[0]} and ${LIMITS.name[1]} characters.`;
  }

  const email = values.email.trim();
  if (!EMAIL_PATTERN.test(email) || email.length > 254) {
    errors.email = "Enter a valid email address.";
  }

  const subject = values.subject.trim();
  if (subject.length < LIMITS.subject[0] || subject.length > LIMITS.subject[1]) {
    errors.subject = `Subject must be between ${LIMITS.subject[0]} and ${LIMITS.subject[1]} characters.`;
  }

  const message = values.message.trim();
  if (message.length < LIMITS.message[0] || message.length > LIMITS.message[1]) {
    errors.message = `Message must be between ${LIMITS.message[0]} and ${LIMITS.message[1]} characters.`;
  }

  return errors;
}

function Contact() {
  const { user } = useAuth();

  const [values, setValues] = useState({
    name: "",
    email: "",
    subject: "",
    message: "",
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  // Fill in name and email for a logged-in person (never overwrites typing)
  useEffect(() => {
    if (!user) return;
    setValues((previous) => ({
      ...previous,
      name: previous.name || user.name || "",
      email: previous.email || user.email || "",
    }));
  }, [user]);

  const setField = (field) => (event) => {
    const value = event.target.value;
    setValues((previous) => ({ ...previous, [field]: value }));
    if (errors[field]) {
      setErrors((previous) => ({ ...previous, [field]: "" }));
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    setFormError("");
    const nextErrors = validate(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      await sendContactMessage({
        name: values.name.trim(),
        email: values.email.trim(),
        subject: values.subject.trim(),
        message: values.message.trim(),
      });
      setSent(true);
      setValues((previous) => ({ ...previous, subject: "", message: "" }));
    } catch (error) {
      const code = error.response && error.response.status;
      if (code === 429) {
        setFormError(
          "You have sent several messages recently. Please try again in about an hour."
        );
      } else {
        setFormError(getErrorMessage(error));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mx-auto max-w-page px-4 py-10 sm:px-8 sm:py-16">
      <div className="mb-8 sm:mb-10">
        <h1 className="text-3xl font-extrabold sm:text-4xl">Contact us</h1>
        <p className="mt-3 max-w-2xl text-base text-ink-soft">
          Have a question or need help? Send us a message and we will reply by
          email.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_24rem] lg:items-start lg:gap-8">
        {/* Form: first on phone, left column from lg */}
        <div className="rounded-2xl border border-line bg-surface p-5 shadow-soft sm:p-8 lg:col-start-1 lg:row-start-1">
          {sent ? (
            <div className="py-6 text-center" role="status">
              <span
                aria-hidden="true"
                className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success-50 text-xl text-success-600"
              >
                ✓
              </span>
              <h2 className="mt-4 text-xl font-semibold text-ink">
                Message sent
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-soft">
                Thank you for getting in touch. We will reply to the email
                address you gave us.
              </p>
              <div className="mt-6 flex justify-center">
                <Button variant="secondary" onClick={() => setSent(false)}>
                  Send another message
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              {formError && (
                <p
                  role="alert"
                  className="rounded-xl bg-danger-50 p-3 text-sm text-danger-600"
                >
                  {formError}
                </p>
              )}

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="contact-name" className={labelClass}>
                    Your name
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    autoComplete="name"
                    value={values.name}
                    onChange={setField("name")}
                    maxLength={LIMITS.name[1]}
                    className={fieldClass}
                    aria-invalid={Boolean(errors.name)}
                  />
                  {errors.name && <p className={errorClass}>{errors.name}</p>}
                </div>

                <div>
                  <label htmlFor="contact-email" className={labelClass}>
                    Email address
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    autoComplete="email"
                    value={values.email}
                    onChange={setField("email")}
                    maxLength={254}
                    className={fieldClass}
                    aria-invalid={Boolean(errors.email)}
                  />
                  {errors.email && <p className={errorClass}>{errors.email}</p>}
                </div>
              </div>

              <div>
                <label htmlFor="contact-subject" className={labelClass}>
                  Subject
                </label>
                <input
                  id="contact-subject"
                  type="text"
                  value={values.subject}
                  onChange={setField("subject")}
                  maxLength={LIMITS.subject[1]}
                  className={fieldClass}
                  aria-invalid={Boolean(errors.subject)}
                />
                {errors.subject && (
                  <p className={errorClass}>{errors.subject}</p>
                )}
              </div>

              <div>
                <label htmlFor="contact-message" className={labelClass}>
                  Message
                </label>
                <textarea
                  id="contact-message"
                  rows={6}
                  value={values.message}
                  onChange={setField("message")}
                  maxLength={LIMITS.message[1]}
                  className={fieldClass}
                  aria-invalid={Boolean(errors.message)}
                />
                <div className="mt-1.5 flex items-start justify-between gap-3">
                  <div>
                    {errors.message && (
                      <p className="text-xs text-danger-600">
                        {errors.message}
                      </p>
                    )}
                  </div>
                  <p className="shrink-0 text-xs text-ink-muted">
                    {values.message.length} / {LIMITS.message[1]}
                  </p>
                </div>
              </div>

              <Button type="submit" loading={submitting} className="w-full sm:w-auto">
                Send message
              </Button>
            </form>
          )}
        </div>

        {/* Side information */}
        <aside className="rounded-2xl border border-line bg-surface p-5 shadow-soft sm:p-6 lg:col-start-2 lg:row-start-1">
          <h2 className="text-lg font-semibold text-ink">How we can help</h2>
          <ul className="mt-4 space-y-3">
            {topics.map((topic) => (
              <li
                key={topic}
                className="flex gap-3 text-sm leading-relaxed text-ink-muted"
              >
                <span
                  aria-hidden="true"
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500"
                />
                <span>{topic}</span>
              </li>
            ))}
          </ul>
          <p className="mt-5 border-t border-line pt-4 text-xs leading-relaxed text-ink-muted">
            Please check that your email address is correct, because that is
            how we will reply to you.
          </p>
        </aside>
      </div>
    </section>
  );
}

export default Contact;