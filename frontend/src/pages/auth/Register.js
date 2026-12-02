import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import AuthLayout from "../../components/auth/AuthLayout";
import Button from "../../components/common/Button";
import Input from "../../components/common/Input";
import Loader from "../../components/common/Loader";
import { useAuth } from "../../context/AuthContext";
import { getErrorMessage } from "../../services/api";
import { getDashboardPath } from "../../utils/roleUtils";

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const roleOptions = [
  {
    value: "customer",
    title: "I need a service",
    text: "Find and book providers",
  },
  {
    value: "provider",
    title: "I offer a skill",
    text: "Get booking requests",
  },
];

function Register() {
  const { user, loading, register } = useAuth();

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    role: "customer",
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  if (loading) return <Loader fullPage label="Loading..." />;

  // Logged in already (or just registered): go to the dashboard
  if (user) {
    return <Navigate to={getDashboardPath(user.role)} replace />;
  }

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: "" }));
    setFormError("");
  };

  // These rules match the backend, so the person sees the problem
  // before anything is sent.
  const validate = () => {
    const newErrors = {};
    const name = form.name.trim();

    if (!name) {
      newErrors.name = "Please enter your name.";
    } else if (name.length < 2 || name.length > 80) {
      newErrors.name = "Name must be between 2 and 80 characters.";
    }

    if (!form.email.trim()) {
      newErrors.email = "Please enter your email.";
    } else if (!emailRegex.test(form.email.trim())) {
      newErrors.email = "Please enter a valid email address.";
    }

    if (!form.password) {
      newErrors.password = "Please create a password.";
    } else if (form.password.length < 8) {
      newErrors.password = "Password must be at least 8 characters.";
    } else if (form.password.length > 128) {
      newErrors.password = "Password cannot be longer than 128 characters.";
    }

    if (!form.confirmPassword) {
      newErrors.confirmPassword = "Please confirm your password.";
    } else if (form.confirmPassword !== form.password) {
      newErrors.confirmPassword = "The two passwords do not match.";
    }

    return newErrors;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const newErrors = validate();
    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;

    setSubmitting(true);
    setFormError("");

    try {
      await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        role: form.role,
      });
      // The redirect happens automatically once the user is set.
    } catch (error) {
      const status = error.response?.status;
      if (status === 409) {
        setErrors({ email: "An account with this email already exists." });
      } else if (status === 429) {
        setFormError(
          "Too many attempts. Please wait about 15 minutes and try again."
        );
      } else {
        setFormError(getErrorMessage(error));
      }
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="It takes less than a minute."
      footer={
        <>
          Already have an account?{" "}
          <Link
            to="/login"
            className="font-medium text-brand-600 hover:text-brand-700"
          >
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {formError && (
          <div
            role="alert"
            className="rounded-xl border border-danger-600/20 bg-danger-50 px-4 py-3 text-sm text-danger-600"
          >
            {formError}
          </div>
        )}

        {/* Role choice */}
        <fieldset>
          <legend className="mb-1.5 block text-sm font-medium text-ink">
            I want to
          </legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {roleOptions.map((option) => (
              <label key={option.value} className="cursor-pointer">
                <input
                  type="radio"
                  name="role"
                  value={option.value}
                  checked={form.role === option.value}
                  onChange={handleChange}
                  className="peer sr-only"
                />
                <span className="block rounded-xl border border-line bg-surface px-4 py-3 transition-colors duration-200 hover:bg-stone-50 peer-checked:border-brand-500 peer-checked:bg-brand-50 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500">
                  <span className="block text-sm font-medium text-ink">
                    {option.title}
                  </span>
                  <span className="block text-xs text-ink-muted">
                    {option.text}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <Input
          label="Full name"
          name="name"
          type="text"
          autoComplete="name"
          placeholder="Your name"
          value={form.name}
          onChange={handleChange}
          error={errors.name}
        />

        <Input
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={form.email}
          onChange={handleChange}
          error={errors.email}
        />

        <Input
          label="Password"
          name="password"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          placeholder="At least 8 characters"
          hint="Use 8 or more characters."
          value={form.password}
          onChange={handleChange}
          error={errors.password}
        />

        <div>
          <Input
            label="Confirm password"
            name="confirmPassword"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder="Type the password again"
            value={form.confirmPassword}
            onChange={handleChange}
            error={errors.confirmPassword}
          />
          <label className="mt-2 flex cursor-pointer items-center gap-2 text-xs text-ink-soft">
            <input
              type="checkbox"
              checked={showPassword}
              onChange={(event) => setShowPassword(event.target.checked)}
              className="h-4 w-4 rounded border-line accent-brand-600"
            />
            Show passwords
          </label>
        </div>

        <Button type="submit" fullWidth size="lg" loading={submitting}>
          {submitting ? "Creating account..." : "Create account"}
        </Button>
      </form>
    </AuthLayout>
  );
}

export default Register;