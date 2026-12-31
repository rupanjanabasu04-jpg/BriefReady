const { test, expect } = require("@playwright/test");
test("review and copy without login", async ({ page, context }) => {
  const origin = process.env.BASE_URL || "http://localhost:3000";
  await context.grantPermissions(["clipboard-read", "clipboard-write"], {
    origin,
  });
  await page.goto(origin);
  const click = (name) => page.getByRole("button", { name }).click();
  await click(/Try an example/);
  await click(/Review request/);
  const add = page.getByRole("button", { name: "Add to checklist" });
  await add.first().click();
  await add.first().click();
  await click(/^Brief$/);
  await click(/Copy brief/);
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain("☐ contact form");
  await click(/^Questions$/);
  await click(/Copy questions/);
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain("How many pages");
});
test("check responsive widths, review and undo", async ({ page }) => {
  const origin = process.env.BASE_URL || "http://localhost:3000";
  await page.goto(origin);
  const click = (name) => page.getByRole("button", { name }).click();
  await page.waitForLoadState("networkidle");
  const widths = async (view) => {
    for (const width of [1440, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 940 });
      await page.screenshot({
        path: "test-results/" + view + width + ".png",
        fullPage: true,
      });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }
  };
  await widths("editor");
  await click(/Try an example/);
  await click(/Review request/);
  await page.locator("#findings").waitFor();
  await widths("review");
  await click(/“contact form”/);
  await expect(page.locator("#source mark")).toHaveText("contact form");
  await page
    .locator("#reply")
    .fill("Launch on 1 March. We’ll supply the copy.");
  await click(/Preview changes/);
  await page
    .locator(".paper article")
    .filter({ hasText: "Launch on 1 March" })
    .getByRole("button", { name: "Approve", exact: true })
    .click();
  await click(/^Questions$/);
  await expect(page.locator("#draft")).toHaveValue(/Who will supply/);
  await expect(page.locator("#draft")).not.toHaveValue(/Which date/);
  await click(/Undo last approval/);
  await expect(page.locator("#draft")).toHaveValue(/Which date/);
});
