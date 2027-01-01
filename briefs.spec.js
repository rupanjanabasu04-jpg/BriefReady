const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;
const site = process.env.BASE_URL || "http://127.0.0.1:3100";

test("named briefs survive reload and leave the remembered review intact", async ({
  page,
}) => {
  await page.goto(site, { waitUntil: "networkidle" });
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.locator("#request").fill("Build a website. No payments.");
  await click("Review request");
  await click("Brief");
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.locator("#draft").fill("Remember this review");
  await page.getByLabel("Remember draft").check();
  await click("My briefs");
  await page.getByLabel("Brief name").fill("Alpha");
  await click("Save brief");
  await page.getByLabel("Brief name").fill("Beta");
  await click("Save as new");
  await click("Rename Beta");
  await page.getByLabel("New name").fill("Gamma");
  await click("Rename brief");
  await page.getByLabel("Search briefs").fill("GAM");
  await expect(page.getByRole("button", { name: "Open Alpha" })).toHaveCount(0);
  await click("Open Gamma");
  await click("Open brief");
  await click("Brief");
  await expect(page.locator("#draft")).toHaveValue("Remember this review");
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.locator("#draft").fill("Only Gamma");
  await click("My briefs");
  await click("Save changes to “Gamma”");
  await click("Delete Alpha");
  await click("Cancel");
  await click("Delete Alpha");
  await click("Delete brief");
  await page.reload({ waitUntil: "networkidle" });
  await click("Brief");
  await expect(page.locator("#draft")).toHaveValue("Remember this review");
  await click("My briefs");
  await expect(page.getByRole("button", { name: "Open Alpha" })).toHaveCount(0);
  await click("Open Gamma");
  await click("Open brief");
  await click("Brief");
  await expect(page.locator("#draft")).toHaveValue("Only Gamma");
});

test("mobile request-only save, search and reopen", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto(site, { waitUntil: "networkidle" });
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.locator("#request").fill("Make a logo.");
  await click("My briefs");
  await page.getByLabel("Brief name").fill("Brand");
  await click("Save brief");
  await page.getByLabel("Search briefs").fill("logo");
  await expect(page.getByRole("button", { name: "Open Brand" })).toBeVisible();
  expect(
    await page
      .getByRole("dialog")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true);
  expect(
    (
      await new AxeBuilder({ page }).include(".library").analyze()
    ).violations.map((v) => v.id),
  ).toEqual([]);
  await page.reload({ waitUntil: "networkidle" });
  await click("My briefs");
  await click("Open Brand");
  await expect(page.locator("#request")).toHaveValue("Make a logo.");
});
