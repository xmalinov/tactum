import { defineConfig } from "vitest/config";
import preact from "@preact/preset-vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  base: "/tactum/",
  plugins: [
    preact(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.svg"],
      manifest: {
        name: "Tactum: Precision Metronome",
        short_name: "Tactum",
        description: "Precision metronome PWA",
        start_url: "/tactum/",
        scope: "/tactum/",
        display: "standalone",
        background_color: "#101114",
        theme_color: "#101114",
        icons: [],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,wav}"],
      },
    }),
  ],
  test: {
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
