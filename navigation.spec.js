const { test, expect } = require("@playwright/test");
const site = process.env.BASE_URL || "http://127.0.0.1:3100";

for (const width of [320, 1440]) {
  test(`step navigation preserves work at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 820 });
    await page.goto(site, { waitUntil: "networkidle" });
    const button = name => page.getByRole("button", { name, exact: true });
    const current = page.locator('[aria-current="step"]');
    await expect(current).toHaveAccessibleName("Request");
    await expect(button("Brief")).toBeDisabled();
    await page.locator("#request").fill("Build a website. No login.");
    await button("Review request").click();
    await expect(current).toHaveAccessibleName("Review");
    await button("Add to checklist").click();
    await page.locator("#reply").fill("Use five pages.");
    await button("Next").click();
    await expect(current).toHaveAccessibleName("Brief");
    await expect(page.locator("#draft")).toHaveValue(/website/);
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await page.locator("#draft").fill("My edited project brief");
    await button("Next").click();
    await expect(current).toHaveAccessibleName("Questions");
    await expect(button("Next")).toHaveCount(0);
    for (const screen of ["Brief", "Review", "Request"]) {
      await button("Back").click();
      await expect(current).toHaveAccessibleName(screen);
    }
    await button("Next").click();
    await expect(page.locator("#reply")).toHaveValue("Use five pages.");
    await button("Next").click();
    await expect(page.locator("#draft")).toHaveValue("My edited project brief");
    await button("Request").click();
    await page.locator("#request").fill("A different request");
    await expect(button("Questions")).toBeDisabled();
    await button("Return to brief").click();
    await expect(page.locator("#draft")).toHaveValue("My edited project brief");
  });
}
