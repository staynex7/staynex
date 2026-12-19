/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        // Deep sea blue + white theme. Token NAMES are unchanged from the
        // original build (paper/ink/rust/forest/gold) so every component
        // reskins from here; only the values moved.
        paper: "#F3F8FC",   // cool white page background
        ink: "#08304F",     // deep sea blue: text, headings, primary buttons
        rust: "#1B6FA8",    // ocean blue accent: links, focus rings, hover (5.4:1 on white)
        forest: "#1E7B5A",  // success states (kept green on purpose, for meaning)
        gold: "#C9962C",    // pending/attention accents
        danger: "#B3382C",  // errors and destructive actions (red, 5.9:1 on white)
        sky: "#8FD0F5",     // light blue for text on deep-sea backgrounds
        deep: "#04213A",    // darkest sea blue, for hero gradients
      },
      boxShadow: {
        soft: "0 1px 2px rgba(8,48,79,.04), 0 4px 16px -4px rgba(8,48,79,.08)",
        lift: "0 2px 4px rgba(8,48,79,.04), 0 20px 40px -12px rgba(8,48,79,.22)",
        glow: "0 0 0 1px rgba(201,150,44,.35), 0 8px 24px -6px rgba(201,150,44,.35)",
      },
      backgroundImage: {
        "sea": "radial-gradient(1200px 500px at 85% -10%, rgba(143,208,245,.28), transparent 60%), radial-gradient(800px 400px at -5% 110%, rgba(27,111,168,.55), transparent 60%), linear-gradient(135deg, #04213A 0%, #08304F 55%, #0d4673 100%)",
      },
      fontFamily: {
        display: ["Fraunces", "Georgia", "serif"],
        sans: ["IBM Plex Sans", "system-ui", "sans-serif"],
        mono: ["IBM Plex Mono", "monospace"],
      },
    },
  },
  plugins: [],
};
