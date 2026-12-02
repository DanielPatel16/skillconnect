/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.js", "./public/index.html"],
  theme: {
    extend: {
      colors: {
        canvas: "#FAFAF9",
        surface: "#FFFFFF",
        line: "#E7E5E4",
        ink: {
          DEFAULT: "#18181B",
          soft: "#52525B",
          muted: "#71717A",
        },
        brand: {
          50: "#F0FDFA",
          100: "#CCFBF1",
          200: "#99F6E4",
          500: "#0D9488",
          600: "#0F766E",
          700: "#115E59",
        },
        success: {
          50: "#F0FDF4",
          600: "#16A34A",
        },
        danger: {
          50: "#FEF2F2",
          600: "#DC2626",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        heading: ["Manrope", "Inter", "system-ui", "sans-serif"],
      },
      boxShadow: {
        soft: "0 1px 2px rgba(24, 24, 27, 0.04), 0 8px 24px rgba(24, 24, 27, 0.06)",
        lift: "0 2px 4px rgba(24, 24, 27, 0.04), 0 16px 40px rgba(24, 24, 27, 0.10)",
      },
      maxWidth: {
        page: "72rem",
      },
    },
  },
  plugins: [],
};