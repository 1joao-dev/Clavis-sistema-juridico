import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: { extend: { colors: { clavis: { black: "#08090b", panel: "#111317", gold: "#d7ad62", muted: "#8f949e" } } } },
  plugins: []
};
export default config;