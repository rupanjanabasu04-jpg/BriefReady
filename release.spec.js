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
  await click("Add a missed point");
  await click("Add to checklist");
  await click("Brief");
  const value = await page.locator("#draft").inputValue();
  expect(value).toContain("☐ sundial (manually selected)");
  const pending = page.waitForEvent("download");
  await click("Save .txt");
  expect(fs.readFileSync(await (await pending).path(), "utf8")).toBe(value);
});

test("undoing copy ownership preserves a separately chosen deadline", async ({
  page,
}) => {
  await open(page);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await page
    .locator("#request")
    .fill("Build a website. Launch on 3 May. Launch on 8 May.");
  await click("Review request");
  await page.locator("#reply").fill("We supply the copy.");
  await click("Preview changes →");
  await click("Approve");
  await click("Use 3 May");
  await page.getByRole("dialog").getByRole("button", { name: "Choose date" }).click();
  await click("Undo last approval");
  await click("Brief");
  await expect(page.locator("#draft")).toHaveValue(
    /3 May[\s\S]*Who will supply/,
  );
  await expect(page.locator("#draft")).not.toHaveValue(/8 May|We supply/);
});

test("print includes the edited output and hides private requests", async ({ page }) => {
  await open(page);
  await page.locator("#request").fill("Build a website. Private reference 3256.");
  await page.getByRole("button", { name: "Review request" }).click();
  await page.getByRole("button", { name: "Brief", exact: true }).click();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.locator("#draft").fill("Approved work\nContact form");
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".shell")).toBeHidden();
  await expect(page.locator(".printDocument pre")).toHaveText("Approved work\nContact form");
  expect(await page.locator("body").innerText()).not.toContain("3256");
});
