const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;
const site = process.env.BASE_URL || "http://127.0.0.1:3100";
const button = (page, name) => page.getByRole("button", { name, exact: true });

test.beforeEach(async ({ page }) => {
  await page.goto(site, { waitUntil: "networkidle" });
  await page.locator("#request").fill("Build a website.");
});

test("mobile undo restores multiple saved copies without replacing edits", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  const click = name => button(page, name).click();
  await click("Review request");
  await click("Brief");
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.locator("#draft").fill("Saved edits");
  await click("My briefs");
  await page.getByLabel("Brief name").fill("First");
  await click("Save brief");
  await page.getByLabel("Brief name").fill("Second");
  await click("Save as new");
  for (const name of ["First", "Second"]) {
    await click("Delete " + name);
    await click("Delete brief");
    await expect(button(page, "Open " + name)).toHaveCount(0);
  }
  await click("Close my briefs");
  await page.locator("#draft").fill("Separate draft");
  await click("My briefs");
  await expect(button(page, "Undo delete First")).toBeVisible();
  expect((await new AxeBuilder({ page }).include(".library").analyze()).violations.map(v => v.id)).toEqual([]);
  await click("Undo delete First");
  await click("Undo delete Second");
  await click("Close my briefs");
  await expect(page.locator("#draft")).toHaveValue("Separate draft");
  await page.reload({ waitUntil: "networkidle" });
  await click("My briefs");
  await expect(button(page, "Open Second")).toBeVisible();
  await click("Open First");
  await click("Brief");
  await expect(page.locator("#draft")).toHaveValue("Saved edits");
});

test("confirmation defaults to Cancel, Escape returns focus and restore requires consent", async ({ page }) => {
  const click = name => button(page, name).click();
  await click("Try an example");
  await expect(button(page, "Cancel")).toBeFocused();
  expect((await new AxeBuilder({ page }).analyze()).violations.map(v => v.id)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(button(page, "Try an example")).toBeFocused();
  await expect(page.locator("#request")).toHaveValue("Build a website.");
  await click("Review request");
  await click("Brief");
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.locator("#draft").fill("Custom");
  await click("Restore suggested text");
  await click("Cancel");
  await expect(page.locator("#draft")).toHaveValue("Custom");
  await click("Restore suggested text");
  await click("Restore text");
  await expect(page.locator("#draft")).toHaveValue(/PROJECT BRIEF/);
});

test("failed undo stays available for retry", async ({ page }) => {
  const click = name => button(page, name).click();
  await click("My briefs");
  await page.getByLabel("Brief name").fill("Client");
  await click("Save brief");
  await click("Delete Client");
  await click("Delete brief");
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function () {
      Storage.prototype.setItem = original;
      throw new Error("full");
    };
  });
  await click("Undo delete Client");
  await expect(page.getByRole("dialog")).toContainText("Could not restore");
  await click("Undo delete Client");
  await expect(button(page, "Open Client")).toBeVisible();
});

test("cancel keeps approved tasks and custom wording intact", async ({ page }) => {
  const click = name => button(page, name).click();
  await click("Review request");
  await click("Add to checklist");
  await click("Brief");
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.locator("#draft").fill("Custom website");
  await click("Review");
  await click("Included · Remove");
  await click("Cancel");
  await expect(button(page, "Included · Remove")).toBeVisible();
  await click("Included · Remove");
  await click("Apply changes");
  await expect(button(page, "Add to checklist")).toBeVisible();
  await click("Brief");
  await expect(page.locator("#draft")).toHaveValue(/Custom website/);
});

test("remembering an opened brief requires explicit confirmation", async ({ page }) => {
  const click = name => button(page, name).click();
  await click("My briefs");
  await page.getByLabel("Brief name").fill("A");
  await click("Save brief");
  await click("Open A");
  await click("Open brief");
  const remember = page.getByLabel("Remember draft");
  await remember.click();
  await click("Cancel");
  await expect(remember).not.toBeChecked();
  await remember.click();
  await click("Replace draft");
  await expect(remember).toBeChecked();
  await expect(page.locator(".saveState")).toHaveText("Saved");
});
