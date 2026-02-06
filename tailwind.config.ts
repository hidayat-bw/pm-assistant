import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Background colors
        bg: {
          DEFAULT: "#f8fafc",
          card: "#ffffff",
          sidebar: "#0f172a",
          "sidebar-hover": "#1e293b",
          input: "#f1f5f9",
        },
        // Text colors
        text: {
          DEFAULT: "#0f172a",
          secondary: "#475569",
          muted: "#94a3b8",
          sidebar: "#e2e8f0",
          "sidebar-muted": "#64748b",
        },
        // Border
        border: "#e2e8f0",
        // Primary
        primary: {
          DEFAULT: "#2563eb",
          hover: "#1d4ed8",
          light: "#dbeafe",
        },
        // Danger
        danger: {
          DEFAULT: "#dc2626",
          light: "#fee2e2",
        },
        // Success
        success: {
          DEFAULT: "#059669",
          light: "#d1fae5",
        },
        // Warning
        warning: {
          DEFAULT: "#d97706",
          light: "#fef3c7",
        },
      },
      borderRadius: {
        DEFAULT: "12px",
        sm: "8px",
      },
      boxShadow: {
        sm: "0 1px 2px rgba(0,0,0,0.05)",
        DEFAULT: "0 4px 6px -1px rgba(0,0,0,0.1)",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
        mono: ["SF Mono", "Monaco", "monospace"],
      },
    },
  },
  plugins: [],
};
export default config;
