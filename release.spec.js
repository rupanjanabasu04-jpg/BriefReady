const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;
const fs = require("node:fs");
const site = process.env.BASE_URL || "http://127.0.0.1:3100";
async function open(page) {
  page.setDefaultTimeout(10000);
  await page.goto(site, { waitUntil: "networkidle" });
}
test("axe guest screens", async ({ page }) => {
  await open(page);
  for (const view of ["New", "Review", "Brief", "Questions"]) {
    if (view === "Review") {
      await page.locator("#request").fill("Build a logo. No website.");
      await page.getByRole("button", { name: "Review request" }).click();
    } else if (view !== "New")
      await page.getByRole("button", { name: view, exact: true }).click();
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect
      .soft(
        violations.map((v) => [
          v.id,
          v.nodes.map((n) => [n.target, n.failureSummary]),
        ]),
        view,
      )
      .toEqual([]);
  }
});
test("long messages stay editable, manual approval and exact file export", async ({
  page,
}) => {
  await open(page);
  await page.locator("#request").fill("a".repeat(10001));
  await expect(page.locator("form [role=alert]")).toContainText("Shorten");
  await page.locator("#request").fill("Draw a sundial. No website.");
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await click("Review request");
  await page.locator("#source").evaluate((n) => {
    const r = document.createRange();
    r.setStart(n.firstChild, 7);
    r.setEnd(n.firstChild, 14);
    window.getSelection().removeAllRanges();
    window.getSelection().addRange(r);
  });
  await click("Propose selected text");
  await click("Add to checklist");
  await click("Brief");
  const value = await page.locator("#draft").inputValue();
  expect(value).toContain("☐ sundial (manually selected)");
  const pending = page.waitForEvent("download");
  await click("Save .txt");
  expect(fs.readFileSync(await (await pending).path(), "utf8")).toBe(value);
});
