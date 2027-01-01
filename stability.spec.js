const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;
const origin = process.env.BASE_URL || "http://127.0.0.1:3000";
const button = (page, name) => page.getByRole("button", { name, exact: true });
const widths = [320, 360, 390, 412, 768, 1024, 1280, 1440, 1920];
const sample =
  "Build a five-page website with a contact form. No login. Budget is flexible. Launch on 3 May. Launch on 8 May.";
const response =
  "Also add online payments, customer accounts and order tracking.";
async function capture(page, name) {
  if (process.env.BR_EVIDENCE)
    await page.screenshot({
      path: process.env.BR_EVIDENCE + "/" + name + ".png",
    });
}
test.beforeEach(async ({ page }) => {
  await page.goto(origin, { waitUntil: "networkidle" });
  await page.emulateMedia({ reducedMotion: "reduce" });
});
test("context help on keyboard, pointer, disabled controls and dialogs", async ({
  page,
}) => {
  const tip = page.locator("#context-help");
  const input = page.locator("#request");
  const review = button(page, "Review request");
  await review.hover();
  await expect(tip).toContainText("Paste a client message");
  await tip.hover();
  await expect(tip).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(tip).toBeHidden();
  await input.fill("A".repeat(10001));
  await input.hover();
  await review.hover();
  await expect(tip).toContainText("10,000");
  await input.fill("Build a website");
  await input.focus();
  await page.keyboard.press("Tab");
  const gemini = page.getByRole("checkbox", { name: "Use Gemini" });
  if (await gemini.isVisible()) {
    await expect(gemini).toBeFocused();
    await expect(gemini).not.toBeChecked();
    await page.keyboard.press("Tab");
  }
  await expect(review).toBeFocused();
  await expect(review).toHaveAccessibleDescription(/Find tasks/);
  await capture(page, "Tooltip");
  await page.keyboard.press("Escape");
  await expect(tip).toBeHidden();
  await button(page, "My briefs").click();
  const save = button(page, "Save brief");
  await save.hover();
  await expect(tip).toContainText("name first");
  await page.keyboard.press("Escape");
  await expect(tip).toBeHidden();
  await expect(page.getByRole("dialog")).toBeVisible();
});
test("nine responsive widths, risk details, comparison, partial approval and recovery", async ({
  page,
}) => {
  test.setTimeout(150000);
  const click = (name) => button(page, name).click();
  async function layout() {
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        String(width),
      ).toBeLessThanOrEqual(width);
    }
  }
  await layout();
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.locator("#request").fill(sample);
  await click("Review request");
  await click("Add all confirmed");
  const ready = page.getByRole("progressbar");
  const score = () => ready.evaluate((n) => n.value);
  const initial = await score();
  await page.locator('[data-help="Risk alerts"]').press("Enter");
  await expect(page.locator(".risk")).toContainText(["Conflict"]);
  await expect(page.locator(".insights")).toContainText("Budget is flexible");
  await capture(page, "Readiness");
  await page.locator('[data-help="Risk alerts"]').click();
  await page.locator("#reply").fill(response);
  await click("Preview changes →");
  await expect(page.locator(".scopeAlert")).toContainText("3 additional");
  await expect(page.locator(".comparison")).toHaveCount(3);
  await layout();
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.locator(".scopeAlert").evaluate((el) => {
    el.scrollIntoView({ block: "start" });
    window.scrollBy(0, -130);
  });
  await capture(page, "Scope");
  const row = (name) => page.locator(".comparison").filter({ hasText: name });
  await row("order tracking").getByText("Keep pending").click();
  await row("customer accounts").getByText("Reject change").click();
  await click("Approve");
  await expect(page.locator(".comparison")).toHaveCount(0);
  await click("Brief");
  await expect(page.locator("#draft")).toHaveValue(/☐ online payments/);
  await expect(page.locator("#draft")).not.toHaveValue(
    /order tracking|customer accounts/,
  );
  await click("Review");
  await click("Undo last approval");
  await expect(page.locator("#findings")).not.toContainText("online payments");
  await page.locator("#reply").fill("Launch on 10 May.");
  await click("Preview changes →");
  await click("Approve");
  expect(await score()).toBeGreaterThan(initial);
  await click("Undo last approval");
  expect(await score()).toBe(initial);
  await page.getByLabel("Remember draft").check();
  await expect(page.locator(".saveState")).toHaveText("Saved");
  await page.reload({ waitUntil: "networkidle" });
  await page.getByText(/Pending and rejected · 2/).click();
  await expect(page.locator(".pausedChange")).toContainText([
    "Pending",
    "Rejected",
  ]);
  await page.locator(".pausedChange").first().getByRole("button").click();
  await click("Restore reply");
  await expect(page.locator(".comparison")).toHaveCount(2);
  await page.setViewportSize({ width: 390, height: 844 });
  await row("order tracking").scrollIntoViewIfNeeded();
  await capture(page, "Phone");
  await click("Brief");
  await layout();
  await click("Questions");
  await layout();
});
test.describe("touch", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });
  test("tap help, controls and disabled descriptions", async ({ page }) => {
    await button(page, "How it works").tap();
    await page.getByText("Help for this screen").tap();
    await expect(page.locator(".controlGuide")).toContainText(
      "Paste a client message first",
    );
    await button(page, "Got it").tap();
    await page.locator("#request").fill("Design a logo");
    await button(page, "Review request").tap();
    await button(page, "Add to checklist").tap();
    await expect(page.locator("#findings")).toContainText("1 included");
  });
});
test("accessible expanded risks, approval controls and tablet tooltips", async ({
  page,
}) => {
  await page.setViewportSize({ width: 768, height: 880 });
  await page.locator("#request").fill(sample);
  await button(page, "Review request").click();
  await button(page, "Add all confirmed").click();
  await page.locator('[data-help="Readiness"]').click();
  await page.locator('[data-help="Risk alerts"]').click();
  await page.locator("#reply").fill(response);
  await button(page, "Preview changes →").click();
  const control = page.locator(".comparison button").last();
  await control.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await control.hover();
  const tip = page.getByRole("tooltip");
  await expect(tip).toBeVisible();
  const box = await tip.boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(768);
  expect(box.y + box.height).toBeLessThanOrEqual(880);
  const visibleScan = await new AxeBuilder({ page }).analyze();
  expect(visibleScan.violations.map((v) => v.id)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(tip).toHaveCount(0);
  const a = await new AxeBuilder({ page }).analyze();
  expect(a.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual(
    [],
  );
});

test("guest journey from editing through recovered PDF and sharing to reset", async ({
  page,
}) => {
  const click = (name) => button(page, name).click();
  await page.locator("#request").fill(sample);
  await click("Review request");
  for (const state of ["Confirmed", "Missing", "Unclear", "Excluded"])
    await expect(page.locator("#findings")).toContainText(state);
  await button(page, "Add to checklist").first().click();
  await button(page, "Edit").last().click();
  await page.getByLabel("Task wording").fill("Café contact form & enquiry");
  await click("Save edit");
  await click("Add to checklist");
  await click("Brief");
  const draft = page.locator("#draft");
  await expect(draft).toHaveValue(/Café contact form/);
  await click("Questions");
  await expect(draft).toHaveValue(/3 May/);
  await click("Review");
  await page.locator("#reply").fill("Budget is ₹15,000. Launch on 8 May.");
  await click("Preview changes →");
  await page
    .locator(".comparison")
    .filter({ hasText: "₹15,000" })
    .getByText("Approve")
    .click();
  await click("Approve");
  await click("Undo last approval");
  await click("My briefs");
  await page.getByLabel("Brief name").fill("Studio");
  await click("Save brief");
  await expect(button(page, "Open Studio")).toBeVisible();
  await page.reload({ waitUntil: "networkidle" });
  await click("My briefs");
  await click("Open Studio");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await click("Brief");
  const value = await draft.inputValue();
  for (const str of ["Café contact form", "₹15,000", "No login", "3 May"])
    expect(value).toContain(str);
  await capture(page, "ApprovedBrief");
  const download = page.waitForEvent("download");
  await click("Download PDF");
  const bytes = require("node:fs").readFileSync(
    await (await download).path(),
    "latin1",
  );
  for (const str of ["Café contact form", "₹15,000", "No login"])
    expect(bytes).toContain(
      Buffer.from(str, "utf16le").swap16().toString("hex"),
    );
  await page.evaluate(() => {
    window.open = () => ({
      location: {
        replace(url) {
          window.shared = url;
        },
      },
    });
    navigation.addEventListener("navigate", (e) => {
      if (e.destination.url.startsWith("mailto:")) {
        window.email = e.destination.url;
        e.preventDefault();
      }
    });
  });
  await click("WhatsApp");
  await click("Email");
  expect(
    new URL(await page.evaluate(() => window.shared)).searchParams.get("text"),
  ).toBe(value);
  expect(
    new URL(await page.evaluate(() => window.email)).searchParams.get("body"),
  ).toBe(value);
  await click("Start over");
  await click("Clear editor");
  await expect(page.locator("#request")).toHaveValue("");
  await click("My briefs");
  await expect(button(page, "Open Studio")).toBeVisible();
});
