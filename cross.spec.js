const { test, expect } = require("@playwright/test");
const site = process.env.BASE_URL || "http://127.0.0.1:3100";
async function open(page) {
  page.setDefaultTimeout(10000);
  await page.goto(site, { waitUntil: "networkidle" });
}
test("guest review and selective reply", async ({ page }) => {
  await open(page);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await page
    .locator("#request")
    .fill("Build a website. No login. Launch on 1 May.");
  await click("Review request");
  await click("Add to checklist");
  await page.locator("#reply").fill("Launch on 7 June. We supply the copy.");
  await click("Preview changes →");
  await click("Approve");
  await click("Brief");
  await expect(page.locator("#draft")).toHaveValue(
    /☐ website[\s\S]*7 June[\s\S]*No login[\s\S]*Who will supply/,
  );
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 880 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  await click("Undo last approval");
  await expect(page.locator("#draft")).toHaveValue(/1 May/);
});
