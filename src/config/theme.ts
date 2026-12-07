export const THEME_TOKENS = {
  colors: {
    skyBlue: "#2399DC",
    deepBlue: "#1677BB",
    sunshineYellow: "#FFD52E",
    vibrantRed: "#EF3D45",
    warmWhite: "#FFFFFF",
    softBlue: "#E8F5FC",
    paleYellow: "#FFF5C7",
    softPink: "#FCE7E8",
    darkText: "#242424",
  },
  fonts: {
    heading: "var(--font-heading), var(--font-dm-sans), system-ui, sans-serif",
    script: "var(--font-script), cursive",
    body: "var(--font-dm-sans), system-ui, -apple-system, sans-serif",
  },
  layout: {
    maxWidth: "85rem",
  },
} as const;
