const { defineConfig } = require("@playwright/test");
module.exports = defineConfig({
  testMatch: "**/*.spec.js",
  workers: 1,
  projects: [
    {
      name: "chromium",
      use: {
        browserName: "chromium",
        launchOptions: process.env.CHROMIUM_PATH
          ? { executablePath: process.env.CHROMIUM_PATH }
          : {},
      },
    },
    ...["firefox", "webkit"].map((browserName) => ({
      name: browserName,
      testMatch: "**/cross.spec.js",
      use: { browserName },
    })),
  ],
  timeout: 60000,
});
