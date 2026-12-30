import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.mochi.sealcube",
  appName: "Seal Cube",
  webDir: "dist",
  backgroundColor: "#120b2e",
  android: {
    allowMixedContent: false,
  },
};

export default config;
