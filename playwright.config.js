const { defineConfig } = require("@playwright/test");
module.exports = defineConfig({
  testMatch: "**/*.spec.js",
  workers: 1,
  use: {
    launchOptions: process.env.CHROMIUM_PATH
      ? { executablePath: process.env.CHROMIUM_PATH }
      : {},
  },
  timeout: 60000,
});
