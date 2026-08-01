import type { Config } from "tailwindcss";
import tailwindcssAnimate from "tailwindcss-animate";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}"
  ],
  theme: {
    extend: {
      // One typeface. The approved brand board is entirely sans-serif, so
      // `font-serif` is deliberately mapped to the same Inter stack: legacy
      // `font-serif` headings keep their markup but render in brand type
      // instead of falling back to Georgia. Display hierarchy comes from
      // weight, size, and tracking -- see app/layout.tsx.
      fontFamily: {
        sans: ["var(--font-sans)", "Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        serif: ["var(--font-sans)", "Inter", "ui-sans-serif", "system-ui", "sans-serif"]
      },
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))"
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))"
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))"
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))"
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))"
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))"
        },
        gold: {
          DEFAULT: "hsl(var(--primary))",
          highlight: "hsl(var(--accent))"
        },
        "surface-raised": "hsl(var(--cl-panel-raised-hsl))",
        dim: "hsl(var(--cl-dim-hsl))"
      },
      borderRadius: {
        lg: "0.5rem",
        md: "calc(0.5rem - 2px)",
        sm: "calc(0.5rem - 4px)",
        "cl-chip": "var(--cl-radius-chip)",
        "cl-control": "var(--cl-radius-control)",
        "cl-surface": "var(--cl-radius-surface)",
        "cl-overlay": "var(--cl-radius-overlay)"
      }
    }
  },
  plugins: [tailwindcssAnimate]
};

export default config;
