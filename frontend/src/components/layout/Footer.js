import { Link } from "react-router-dom";

const exploreLinks = [
  { label: "Explore Services", to: "/services" },
  { label: "Categories", to: "/categories" },
  { label: "Become a Provider", to: "/become-a-provider" },
];

const companyLinks = [
  { label: "About Us", to: "/about" },
  { label: "Contact Us", to: "/contact" },
];

const accountLinks = [
  { label: "Log in", to: "/login" },
  { label: "Sign up", to: "/register" },
];

function FooterColumn({ title, links }) {
  return (
    <div>
      <h4 className="font-sans text-sm font-semibold text-white">{title}</h4>
      <ul className="mt-4 space-y-1">
        {links.map((link) => (
          <li key={link.to}>
            <Link
              to={link.to}
              className="inline-block py-1.5 text-sm text-stone-400 transition-colors duration-200 hover:text-white"
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Footer() {
  return (
    <footer className="mt-16 bg-ink text-white sm:mt-24">
      <div className="mx-auto max-w-page px-4 py-12 sm:px-8 sm:py-14">
        {/* Phone: 2 columns. Tablet and up (md): 4 columns. */}
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-4 md:gap-x-10">
          <div className="col-span-2">
            <p className="font-heading text-xl font-extrabold tracking-tight text-white">
              Skill<span className="text-brand-200">Connect</span>
            </p>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-stone-400">
              Find trusted skilled people for the work you need, or offer your
              own skills and grow your income.
            </p>
          </div>

          <FooterColumn title="Explore" links={exploreLinks} />

          <div className="space-y-8">
            <FooterColumn title="Company" links={companyLinks} />
            <FooterColumn title="Account" links={accountLinks} />
          </div>
        </div>

        <div className="mt-10 border-t border-white/10 pt-6 sm:mt-12">
          <p className="text-xs text-stone-500">
            &copy; {new Date().getFullYear()} SkillConnect. All rights
            reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}

export default Footer;