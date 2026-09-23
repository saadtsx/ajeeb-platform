import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ajeeb: {
          DEFAULT: "#6C2BD9",
          deep: "#2D1154",
          lavender: "#F7F2FF",
          border: "#E5DDF7",
          text: "#1A1A2E",
          muted: "#6B7280",
          green: "#00A651",
        },
        brand: {
          DEFAULT: "#570DA4",
          dark: "#42107A",
          light: "#ECDEFB",
          muted: "#EAD7F6",
          display: "#7E30C4",
        },
        surface: {
          DEFAULT: "#FFFFFF",
          page: "#EFEDF4",
          alt: "#F3EEF9",
        },
        ink: {
          DEFAULT: "#23212B",
          muted: "#6A6777",
        },
        line: "#E4E2EA",
        lavender: {
          DEFAULT: "#EAD7F6",
          soft: "#F2E8FF",
          menu: "#ECDEFB",
        },
        product: {
          bg: "#F7EEFE",
          border: "#EAD9FB",
        },
        accent: {
          pink: "#FF5EA8",
          teal: "#1C8A82",
          orange: "#DD5B2F",
        },
        status: {
          ok: "#1E8A3B",
          warn: "#BA7A10",
          bad: "#BC2D2D",
        },
      },
      fontFamily: {
        sans: ["var(--font-poppins)", "system-ui", "sans-serif"],
        arabic: ["var(--font-noto-arabic)", "system-ui", "sans-serif"],
      },
      borderRadius: {
        btn: "6px",
        panel: "8px",
        card: "8px",
        pill: "9999px",
        nav: "10px",
      },
      boxShadow: {
        card: "0 4px 24px rgba(35, 21, 56, 0.08)",
        legacy: "0 10px 28px rgba(54, 13, 105, 0.12)",
      },
      keyframes: {
        "fade-in-backdrop": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
        "slide-up-sheet": {
          from: { transform: "translateY(100%)" },
          to: { transform: "translateY(0)" },
        },
        "toast-in": {
          from: { opacity: "0", transform: "translate(-50%, -8px)" },
          to: { opacity: "1", transform: "translate(-50%, 0)" },
        },
        "toast-out": {
          from: { opacity: "1", transform: "translate(-50%, 0)" },
          to: { opacity: "0", transform: "translate(-50%, -8px)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "200% 0" },
          "100%": { backgroundPosition: "-200% 0" },
        },
        "qty-pop": {
          "0%": { transform: "scale(1.35)", opacity: "0.7" },
          "100%": { transform: "scale(1)", opacity: "1" },
        },
        "cart-bar-in": {
          from: { opacity: "0", transform: "translateY(12px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "timeline-step": {
          "0%": { transform: "scale(1)", opacity: "1" },
          "40%": { transform: "scale(1.02)", opacity: "0.92" },
          "100%": { transform: "scale(1)", opacity: "1" },
        },
        "live-badge": {
          "0%": { transform: "scale(1.2)", opacity: "0.75" },
          "100%": { transform: "scale(1)", opacity: "1" },
        },
        "slide-in-start": {
          from: { transform: "translateX(calc(-100% * var(--slide-dir, 1)))" },
          to: { transform: "translateX(0)" },
        },
        "order-confirm-pop": {
          "0%": { transform: "scale(0.55)", opacity: "0" },
          "65%": { transform: "scale(1.06)", opacity: "1" },
          "100%": { transform: "scale(1)", opacity: "1" },
        },
        "order-confirm-ring": {
          "0%": { transform: "scale(0.9)", opacity: "0.45" },
          "100%": { transform: "scale(1.45)", opacity: "0" },
        },
        "order-confirm-check-draw": {
          from: { strokeDashoffset: "22" },
          to: { strokeDashoffset: "0" },
        },
        "order-confirm-fade-up": {
          from: { opacity: "0", transform: "translateY(10px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "order-confirm-sequence": {
          from: { opacity: "1" },
          to: { opacity: "1" },
        },
        "empty-cart-enter": {
          from: { opacity: "0", transform: "translateY(14px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "order-confirm-confetti": {
          "0%": {
            transform: "translate(0, 0) scale(1)",
            opacity: "1",
          },
          "70%": { opacity: "1" },
          "100%": {
            transform:
              "translate(var(--confetti-x, 0), var(--confetti-y, 0)) scale(0)",
            opacity: "0",
          },
        },
        "order-confirm-check-bounce": {
          "0%, 70%": { transform: "scale(1)" },
          "82%": { transform: "scale(1.08)" },
          "100%": { transform: "scale(1)" },
        },
      },
      animation: {
        "fade-in-backdrop": "fade-in-backdrop 0.2s ease-out forwards",
        "slide-up-sheet": "slide-up-sheet 0.28s cubic-bezier(0.32, 0.72, 0, 1) forwards",
        "toast-in": "toast-in 0.22s ease-out forwards",
        "toast-out": "toast-out 0.18s ease-in forwards",
        shimmer: "shimmer 1.4s ease-in-out infinite",
        "qty-pop": "qty-pop 0.22s cubic-bezier(0.34, 1.4, 0.64, 1) forwards",
        "cart-bar-in": "cart-bar-in 0.28s cubic-bezier(0.32, 0.72, 0, 1) forwards",
        "timeline-step": "timeline-step 0.45s cubic-bezier(0.32, 0.72, 0, 1) forwards",
        "live-badge": "live-badge 0.3s cubic-bezier(0.34, 1.2, 0.64, 1) forwards",
        "slide-in-start": "slide-in-start 0.24s cubic-bezier(0.32, 0.72, 0, 1) forwards",
        "order-confirm-pop":
          "order-confirm-pop 0.42s cubic-bezier(0.34, 1.35, 0.64, 1) forwards",
        "order-confirm-ring":
          "order-confirm-ring 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards",
        "order-confirm-check-draw":
          "order-confirm-check-draw 0.32s cubic-bezier(0.4, 0, 0.2, 1) 0.18s forwards",
        "order-confirm-fade-up":
          "order-confirm-fade-up 0.34s cubic-bezier(0.32, 0.72, 0, 1) forwards",
        "order-confirm-sequence":
          "order-confirm-sequence 0.72s linear forwards",
        "empty-cart-enter":
          "empty-cart-enter 0.45s cubic-bezier(0.32, 0.72, 0, 1) forwards",
        "order-confirm-confetti":
          "order-confirm-confetti 0.65s cubic-bezier(0.16, 1, 0.3, 1) 0.1s backwards",
        "order-confirm-check-bounce":
          "order-confirm-check-bounce 0.6s cubic-bezier(0.34, 1.56, 0.64, 1) 0.15s backwards",
      },
    },
  },
  plugins: [],
};

export default config;
