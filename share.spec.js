const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;
const fs = require("node:fs");
const site = process.env.BASE_URL || "http://127.0.0.1:3100";
const button = (page, name) => page.getByRole("button", { name, exact: true });

test.beforeEach(async ({ page }) => {
  await page.goto(site, { waitUntil: "networkidle" });
  await page.locator("#request").fill("Build a website. No payments.");
  await button(page, "Review request").click();
  await button(page, "Brief").click();
});

test("both handoffs use only the active edited output", async ({ page }) => {
  await page.evaluate(() => {
    window.open = () => ({ location: { replace(url) { window.shared = url; } } });
    navigation.addEventListener("navigate", event => {
      if (event.destination.url.startsWith("mailto:")) {
        window.email = event.destination.url;
        event.preventDefault();
      }
    });
  });
  for (const [tab, value] of [["Brief", "☑ Café & logo\nFee #1 + tax"], ["Questions", "1. Who supplies A&B?"]]) {
    await button(page, tab).click();
    if (tab === "Brief") await page.getByRole("button", { name: "Edit", exact: true }).click();
    await page.locator("#draft").fill(value);
    const expected = tab === "Brief" ? value : "Hi, before I start, could you confirm these?\n\n" + value + "\n\nThank you";
    await button(page, "WhatsApp").click();
    const url = new URL(await page.evaluate(() => window.shared));
    expect(url.origin).toBe("https://wa.me");
    expect(url.searchParams.get("text")).toBe(expected);
    await button(page, "Email").click();
    const email = new URL(await page.evaluate(() => window.email));
    expect(email.searchParams.get("body")).toBe(expected);
  }
});

test("PDF downloads paginate and keep questions separate", async ({ page }, info) => {
  for (const tab of ["Brief", "Questions"]) {
    await button(page, tab).click();
    const value = tab === "Brief" ? "Deliverables\n☑ Café design\n" + "Artwork\n".repeat(51) + "Final proof" : "1. Who supplies the images?";
    if (tab === "Brief") await page.getByRole("button", { name: "Edit", exact: true }).click();
    await page.locator("#draft").fill(value);
    const pending = page.waitForEvent("download");
    await button(page, "Download PDF").click();
    const file = await pending;
    expect(file.suggestedFilename()).toBe("BriefReady-" + tab + ".pdf");
    const path = info.outputPath(tab + ".pdf");
    await file.saveAs(path);
    const data = fs.readFileSync(path, "latin1");
    expect(data.startsWith("%PDF-")).toBe(true);
    expect(data.match(/\/Type \/Page /g)).toHaveLength(tab === "Brief" ? 2 : 1);
    const hex = s => Buffer.from(s, "utf16le").swap16().toString("hex");
    expect(data).toContain(hex(value.split("\n").pop()));
    if (tab === "Questions") {
      expect(data).toContain(hex("Hi, before I start, could you confirm these?"));
      expect(data).toContain(hex("Thank you"));
    }
    expect(data).not.toContain(hex(tab === "Brief" ? "Who supplies" : "Café design"));
  }
});

test("mobile export panel, blocked actions and empty state", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.evaluate(() => {
    window.open = () => null;
    Object.defineProperty(navigator, "clipboard", { value: undefined });
  });
  await button(page, "WhatsApp").click();
  await expect(page.locator("#notice")).toContainText("Couldn’t open");
  await button(page, "Copy brief").click();
  await expect(page.locator("#notice")).toContainText("Clipboard unavailable");
  await page.locator("#draft").fill("x".repeat(8100));
  await button(page, "Email").click();
  await expect(page.locator("#notice")).toContainText("Too long");
  await page.locator("#draft").fill("");
  await expect(page.locator(".sharePanel button:disabled")).toHaveCount(6);
  expect((await new AxeBuilder({ page }).include(".sharePanel").analyze()).violations).toEqual([]);
});
