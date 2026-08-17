import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#171717",
        charcoal: "#222220",
        dusk: "#2f3334",
        stone: "#6f6b63",
        pewter: "#a6a198",
        ivory: "#f7f3ea",
        smoke: "#e8e3d8",
        champagne: "#f3dfb9",
        brass: "#c6a15b",
        amber: "#d79a2b",
        cedar: "#304b43",
        wine: "#6d3133",
        moss: "#304b43",
        gold: "#c6a15b",
        clay: "#8f5b49",
        cream: "#f7f3ea",
        cloud: "#ebe6dc"
      },
      boxShadow: {
        soft: "0 18px 52px rgba(33, 29, 22, 0.1)",
        glass: "0 24px 80px rgba(0, 0, 0, 0.28)",
        halo: "0 0 44px rgba(198, 161, 91, 0.28)"
      }
    }
  },
  plugins: []
};

export default config;
