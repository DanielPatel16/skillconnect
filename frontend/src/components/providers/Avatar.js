import { fileUrl } from "../../services/api";
import { getInitials } from "../../utils/formatUtils";

const sizes = {
  sm: "h-9 w-9 text-xs",
  md: "h-12 w-12 text-sm",
  lg: "h-24 w-24 text-2xl",
};

// Shows the profile photo when there is one, otherwise the person's initials
function Avatar({ name, image, size = "md", className = "" }) {
  const sizeClass = sizes[size] || sizes.md;

  if (image) {
    return (
      <img
        src={fileUrl(image)}
        alt={name || "Profile photo"}
        className={`${sizeClass} shrink-0 rounded-full object-cover ${className}`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`${sizeClass} inline-flex shrink-0 items-center justify-center rounded-full bg-brand-50 font-semibold text-brand-700 ${className}`}
    >
      {getInitials(name)}
    </span>
  );
}

export default Avatar;