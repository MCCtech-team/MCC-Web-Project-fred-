import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#171717",
        charcoal: "#222220",
        dusk: "#2f3334",
        // Darkened from #6f6b63: at that value the token sat at 4.48:1 on the
        // ivory background, just under the 4.5:1 AA threshold for placeholder
        // and secondary text. #6a665e measures ≥5:1 on both white and ivory.
        stone: "#6a665e",
        pewter: "#a6a198",
        ivory: "#f7f3ea",
        smoke: "#e8e3d8",
        champagne: "#f3dfb9",
        brass: "#c6a15b",
        amber: "#d79a2b",
        // cedar is the same hex as moss, gold the same as brass, and cream the
        // same as ivory. Kept for now because roughly 200 class names across the
        // app reference them; collapsing the pairs is a separate mechanical pass.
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
        halo: "0 0 44px rgba(198, 161, 91, 0.28)",
        // The lit-from-above top edge that defines this design language. It was
        // being written out by hand as an arbitrary shadow-[inset_0_1px_0_...]
        // in a dozen different alpha values; these are the two canonical ones.
        lip: "inset 0 1px 0 rgba(255, 255, 255, 0.78)",
        "lip-dark": "inset 0 1px 0 rgba(255, 255, 255, 0.12)"
      },
      backdropBlur: {
        glass: "20px"
      },
      transitionTimingFunction: {
        // The house curve. Already hardcoded in globals.css and in every
        // framer-motion transition in the app; this makes it addressable.
        house: "cubic-bezier(0.22, 1, 0.36, 1)"
      }
    }
  },
  plugins: []
};

export default config;
