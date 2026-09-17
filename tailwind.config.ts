import type { Config } from "tailwindcss";

/**
 * Neutral palette + a single accent (TAG green). Keep the UI quiet:
 * whitespace and type hierarchy carry the layout, colour is for signal only.
 */
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          DEFAULT: "#1c1c1c",
          muted: "#5c5c5a",
          faint: "#8b8b88",
        },
        paper: {
          DEFAULT: "#ffffff",
          sunken: "#f7f7f5",
          line: "#e5e5e1",
        },
        accent: {
          DEFAULT: "#1f6f5c",
          soft: "#e8f1ee",
          strong: "#17564770",
        },
        positive: "#1f6f5c",
        negative: "#b3452f",
        warning: "#a8761f",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "monospace"],
      },
      borderRadius: {
        card: "10px",
      },
      boxShadow: {
        card: "0 1px 2px rgba(28,28,28,0.04), 0 1px 12px rgba(28,28,28,0.03)",
      },
    },
  },
  plugins: [],
};

export default config;
