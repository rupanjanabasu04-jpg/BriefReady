const { test, expect } = require("@playwright/test");
const origin = process.env.BASE_URL || "http://127.0.0.1:3100";
test.beforeEach(async ({ page }) => {
  page.setDefaultTimeout(9000);
  await page.goto(origin);
  await page.waitForLoadState("networkidle");
});
test("four screens at four sizes, keyboard, reduced motion and zoom", async ({
  page,
}) => {
  test.setTimeout(140000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const art = await page.locator("main").evaluate(el => {
    const css = getComputedStyle(el);
    return [css.animationName, css.backgroundImage];
  });
  expect(art[0]).toBe("none");
  expect(art[1]).toContain("silk.");
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  async function inspect(name) {
    for (const width of [1440, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 920 });
      await page.screenshot({
        path: "test-results/" + name + "-" + width + ".png",
        fullPage: true,
      });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      if (width === 390)
        expect(
          await page
            .locator("button:visible")
            .evaluateAll((buttons) =>
              buttons
                .filter((b) => b.getBoundingClientRect().height < 40)
                .map((b) => b.innerText),
            ),
        ).toEqual([]);
    }
    await page.setViewportSize({ width: 1280, height: 960 });
    await page.evaluate(() => (document.body.style.zoom = "2"));
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(1280);
    await page.evaluate(() => (document.body.style.zoom = "1"));
  }
  await inspect("New");
  await page
    .locator("#request")
    .fill(
      "Make a logo. Maybe add " + "more".repeat(90) + " later. No website.",
    );
  await page.locator("#request").press("Control+Enter");
  await page.locator("#findings").waitFor();
  await inspect("Scope");
  await click("Add to checklist");
  await click("Brief");
  await inspect("Brief");
  await click("Questions");
  await inspect("Questions");
});
test("guest example, reset and fresh non-web request", async ({
  context,
  page,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"], {
    origin,
  });
  const click = (name) => page.getByRole("button", { name }).click();
  await click(/Try an example/);
  await click(/^Review request$/);
  await click(/“contact form”/);
  await expect(page.locator("#source mark")).toHaveText("contact form");
  await click(/^New brief$/);
  await page.getByRole("dialog").getByRole("button", { name: "Clear editor" }).click();
  await expect(page.locator("#request")).toHaveValue("");
  await page
    .locator("#request")
    .fill("Design a poster for Harbour Books. No website.");
  await click(/^Review request$/);
  await click(/^Edit$/);
  await page.getByLabel("Task wording").fill("Harbour Books poster");
  await click(/^Save edit$/);
  await click(/^Add to checklist$/);
  await click(/^Brief$/);
  await click(/^Copy brief$/);
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain("Harbour Books poster");
  await expect(page.locator("#draft")).not.toHaveValue(/How many pages/);
  await click(/^New brief$/);
  await page.getByRole("dialog").getByRole("button", { name: "Clear editor" }).click();
  await expect(page.locator("#request")).toHaveValue("");
});
