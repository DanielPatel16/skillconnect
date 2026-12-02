import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import Button from "../common/Button";
import { useAuth } from "../../context/AuthContext";
import { getDashboardPath } from "../../utils/roleUtils";

const navLinks = [
  { label: "Explore Services", to: "/services" },
  { label: "Categories", to: "/categories" },
  { label: "About", to: "/about" },
  { label: "Contact", to: "/contact" },
];

function Logo() {
  return (
    <Link
      to="/"
      className="flex items-center gap-2 font-heading text-xl font-extrabold tracking-tight text-ink"
    >
      <span
        className="flex h-8 w-8 items-center justify-center rounded-xl bg-ink text-sm text-white"
        aria-hidden="true"
      >
        S
      </span>
      <span>
        Skill<span className="text-brand-600">Connect</span>
      </span>
    </Link>
  );
}

function getInitial(name) {
  return name ? name.trim().charAt(0).toUpperCase() : "?";
}

function capitalize(text) {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : "";
}

function Navbar() {
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  // Close both menus whenever the page changes
  useEffect(() => {
    setMobileOpen(false);
    setMenuOpen(false);
  }, [location.pathname]);

  // Close the user menu on outside click or Escape
  useEffect(() => {
    if (!menuOpen) return undefined;

    const handleClick = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (event) => {
      if (event.key === "Escape") setMenuOpen(false);
    };

    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [menuOpen]);

  const handleLogout = async () => {
    setMenuOpen(false);
    setMobileOpen(false);
    await logout();
    navigate("/", { replace: true });
  };

  const dashboardPath = user ? getDashboardPath(user.role) : "/";

  const linkClasses = ({ isActive }) =>
    [
      "text-sm font-medium transition-colors duration-200",
      isActive ? "text-ink" : "text-ink-muted hover:text-ink",
    ].join(" ");

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/85 backdrop-blur">
      <nav
        className="mx-auto flex h-16 max-w-page items-center justify-between px-4 sm:px-8"
        aria-label="Main navigation"
      >
        <Logo />

        {/* Desktop links (from 1024px) */}
        <div className="hidden items-center gap-8 lg:flex">
          {navLinks.map((link) => (
            <NavLink key={link.to} to={link.to} className={linkClasses}>
              {link.label}
            </NavLink>
          ))}
        </div>

        {/* Desktop right side */}
        <div className="hidden items-center gap-3 lg:flex">
          {loading ? (
            <div
              className="h-9 w-28 animate-pulse rounded-full bg-stone-100"
              aria-hidden="true"
            />
          ) : user ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen(!menuOpen)}
                className="flex items-center gap-2 rounded-full border border-line bg-surface py-1 pl-1 pr-3 transition-colors duration-200 hover:bg-stone-50"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label="Open account menu"
              >
                <span
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-ink text-sm font-medium text-white"
                  aria-hidden="true"
                >
                  {getInitial(user.name)}
                </span>
                <span className="max-w-[8rem] truncate text-sm font-medium text-ink">
                  {user.name}
                </span>
                <svg
                  className={`h-4 w-4 text-ink-muted transition-transform duration-200 ${
                    menuOpen ? "rotate-180" : ""
                  }`}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M19 9l-7 7-7-7"
                  />
                </svg>
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-60 overflow-hidden rounded-2xl border border-line bg-surface shadow-lift"
                >
                  <div className="border-b border-line px-4 py-3">
                    <p className="truncate text-sm font-medium text-ink">
                      {user.name}
                    </p>
                    <p className="text-xs text-ink-muted">
                      {capitalize(user.role)}
                    </p>
                  </div>
                  <div className="p-1.5">
                    <Link
                      to={dashboardPath}
                      role="menuitem"
                      className="block rounded-xl px-3 py-2.5 text-sm text-ink-soft hover:bg-stone-100 hover:text-ink"
                    >
                      My dashboard
                    </Link>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="block w-full rounded-xl px-3 py-2.5 text-left text-sm text-ink-soft hover:bg-stone-100 hover:text-ink"
                    >
                      Log out
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              <Button to="/login" variant="ghost" size="sm">
                Log in
              </Button>
              <Button to="/register" size="sm">
                Sign up
              </Button>
            </>
          )}
        </div>

        {/* Mobile / tablet menu button (below 1024px) */}
        <button
          type="button"
          className="flex h-10 w-10 items-center justify-center rounded-full text-ink hover:bg-stone-100 lg:hidden"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? (
            <svg
              className="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="1.8"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6 6l12 12M18 6L6 18"
              />
            </svg>
          ) : (
            <svg
              className="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="1.8"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M4 7h16M4 12h16M4 17h16"
              />
            </svg>
          )}
        </button>
      </nav>

      {/* Mobile / tablet panel */}
      {mobileOpen && (
        <div className="max-h-[calc(100vh-4rem)] overflow-y-auto border-t border-line bg-canvas lg:hidden">
          <div className="mx-auto flex max-w-page flex-col gap-1 px-4 py-4 sm:px-8">
            {navLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) =>
                  [
                    "rounded-xl px-3 py-3 text-base font-medium",
                    isActive
                      ? "bg-stone-100 text-ink"
                      : "text-ink-soft hover:bg-stone-100",
                  ].join(" ")
                }
              >
                {link.label}
              </NavLink>
            ))}

            <div className="mt-3 border-t border-line pt-4">
              {loading ? (
                <div
                  className="h-11 animate-pulse rounded-full bg-stone-100"
                  aria-hidden="true"
                />
              ) : user ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-3 px-1">
                    <span
                      className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-ink text-sm font-medium text-white"
                      aria-hidden="true"
                    >
                      {getInitial(user.name)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink">
                        {user.name}
                      </p>
                      <p className="text-xs text-ink-muted">
                        {capitalize(user.role)}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col gap-3 sm:flex-row">
                    <Button to={dashboardPath} fullWidth>
                      My dashboard
                    </Button>
                    <Button variant="secondary" fullWidth onClick={handleLogout}>
                      Log out
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-3 sm:flex-row">
                  <Button to="/login" variant="secondary" fullWidth>
                    Log in
                  </Button>
                  <Button to="/register" fullWidth>
                    Sign up
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

export default Navbar;