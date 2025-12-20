import { devices, PlaywrightTestConfig } from "@playwright/test";
import { screenReaderConfig } from "@guidepup/playwright";

const config: PlaywrightTestConfig = {
  ...screenReaderConfig,
  testDir: "./src",
  testMatch: "audit.spec.ts",
  timeout: 10 * 60 * 1000, // 10 minutes for long audits
  retries: 0, // Don't retry audits
  reporter: [["list"]],
  projects: [
    {
      name: "webkit",
      use: {
        ...devices["Desktop Safari"],
        headless: false, // VoiceOver requires GUI
        video: "on",
      },
    },
  ],
};

export default config;
