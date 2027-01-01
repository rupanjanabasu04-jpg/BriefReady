const { test, expect } = require("@playwright/test");
const site = process.env.BASE_URL || "http://127.0.0.1:3100";

test.beforeEach(async ({ page }) => {
  await page.goto(site, { waitUntil: "networkidle" });
});

test("only opted-in requests and replies survive reload, with accurate save status", async ({
  page,
}) => {
  const request = page.locator("#request");
  const state = page.locator(".saveState");
  await request.fill("Private text");
  await expect(state).toHaveCount(0);
  await page.reload({ waitUntil: "networkidle" });
  await expect(request).toHaveValue("");
  await request.fill("Build a website.");
  await page.getByLabel("Remember draft").check();
  await expect(state).toHaveText("Saved");
  await request.press("End");
  await request.pressSequentially(" Include a logo.");
  await expect(state).toHaveText("Saved");
  await page.reload({ waitUntil: "networkidle" });
  await expect(request).toHaveValue("Build a website. Include a logo.");
  await request.press("Control+Enter");
  await page.locator("#reply").fill("I will supply the copy");
  await expect(state).toHaveText("Saved");
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.locator("#reply")).toHaveValue("I will supply the copy");
  await page.getByLabel("Remember draft").uncheck();
  await expect(state).toHaveCount(0);
});

test("named autosave is opt-in, handles failed writes and stops when disabled", async ({
  page,
}) => {
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const request = page.locator("#request");
  const toggle = page.getByLabel(/Autosave to/);
  const state = page.locator(".saveState");
  const savedText = () =>
    page.evaluate(() => {
      const key = Object.keys(localStorage).find((key) =>
        key.startsWith("briefready:brief:"),
      );
      return JSON.parse(localStorage.getItem(key)).text;
    });
  await request.fill("First");
  await click("My briefs");
  await page.getByLabel("Brief name").fill("Website");
  await click("Save brief");
  await click("Close my briefs");
  await request.fill("Second");
  await expect(toggle).not.toBeChecked();
  expect(await savedText()).toBe("First");
  await toggle.check();
  await expect(state).toHaveText("Saved");
  expect(await savedText()).toBe("Second");
  await request.fill("Third");
  await expect(state).toHaveText("Saved");
  expect(await savedText()).toBe("Third");
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("Full", "QuotaExceededError");
    };
  });
  await request.fill("Fourth");
  await expect(state).toContainText("Not saved");
  expect(await savedText()).toBe("Third");
  await toggle.uncheck();
  await request.fill("Fifth");
  await expect(state).toHaveCount(0);
  await page.reload({ waitUntil: "networkidle" });
  await click("My briefs");
  await click("Open Website");
  await expect(request).toHaveValue("Third");
  await expect(toggle).not.toBeChecked();
});
