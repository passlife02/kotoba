import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "app.kotoba.japanese",
  appName: "Kotoba 言葉",
  webDir: "dist",
  bundledWebRuntime: false,
  server: {
    androidScheme: "https",
  },
  android: {
    backgroundColor: "#f8f2f0",
    allowMixedContent: false,
  },
};

export default config;
