const { test, expect } = require("@playwright/test");
const origin = process.env.BASE_URL || "http://127.0.0.1:3100";
const legacy = {
  text: "Make a logo.",
  rows: [{ key: "task", quote: "logo", message: "logo", status: "Confirmed" }],
  mode: "Local review",
  replies: [],
  approved: ["logo"],
  edits: { 1: "Saved note" },
};
async function open(page) {
  page.setDefaultTimeout(12000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(origin);
  await page.waitForLoadState("networkidle");
}
test("27 migrates the old draft, reloads, blocks a stale second tab and clears", async ({
  page,
  context,
}) => {
  await page.route("**/api/capabilities", (route) =>
    route.fulfill({ json: { gemini: true } }),
  );
  await open(page);
  await page.evaluate(
    (d) => localStorage.setItem("briefready", JSON.stringify(d)),
    legacy,
  );
  await page.reload();
  await page.getByRole("button", { name: "Brief", exact: true }).click();
  await expect(page.locator("#draft")).toHaveValue("Saved note");
  expect(
    await page.evaluate(() => localStorage.getItem("briefready")),
  ).toBeNull();
  const second = await context.newPage();
  await open(second);
  await second.getByRole("button", { name: "Brief", exact: true }).click();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.locator("#draft").fill("First tab revision");
  await page.waitForFunction(async () => {
    const db = await new Promise((resolve) => {
      const q = indexedDB.open("briefready-workspace");
      q.onsuccess = () => resolve(q.result);
    });
    return new Promise((resolve) => {
      const q = db.transaction("drafts").objectStore("drafts").get("active");
      q.onsuccess = () => {
        db.close();
        resolve(q.result?.value.edits[1] === "First tab revision");
      };
    });
  });
  await second.getByRole("button", { name: "Edit", exact: true }).click();
  await second.locator("#draft").fill("Other change");
  await expect(second.getByRole("status")).toContainText("newer draft");
  await second.reload();
  await second.getByRole("button", { name: "Brief", exact: true }).click();
  await expect(second.locator("#draft")).toHaveValue("First tab revision");
  await second.getByLabel("Remember draft").uncheck();
  await expect
    .poll(() =>
      second.evaluate(async () => {
        const db = await new Promise((resolve) => {
          const q = indexedDB.open("briefready-workspace");
          q.onsuccess = () => resolve(q.result);
        });
        return new Promise((resolve) => {
          const q = db.transaction("drafts").objectStore("drafts").count();
          q.onsuccess = () => {
            db.close();
            resolve(q.result);
          };
        });
      }),
    )
    .toBe(0);
  await second.reload();
  await expect(second.locator("#request")).toHaveValue("");
});
test("27 migration write refusal preserves original and leaves memory review available", async ({
  page,
}) => {
  await page.addInitScript((d) => {
    localStorage.setItem("briefready", JSON.stringify(d));
    IDBObjectStore.prototype.put = () => {
      throw new DOMException("Full", "QuotaExceededError");
    };
  }, legacy);
  await page.route("**/api/capabilities", (route) =>
    route.fulfill({ json: { gemini: true } }),
  );
  await open(page);
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem("briefready"))),
  ).toEqual(legacy);
  await page.locator("#request").fill("Make a flyer.");
  await page.locator("#request").press("Control+Enter");
  await expect(page.locator("#findings")).toContainText("flyer");
});
test("28 malformed JSON, quota, missing configuration, timeout and retry", async ({
  page,
}) => {
  test.setTimeout(110000);
  await page.addInitScript(() => {
    const original = AbortSignal.timeout.bind(AbortSignal);
    AbortSignal.timeout = (ms) => original(ms === 20000 ? 800 : ms);
  });
  await page.route("**/api/capabilities", (route) =>
    route.fulfill({ json: { gemini: true } }),
  );
  await open(page);
  let attempt = 0;
  await page.route("**/api/review", async (route) => {
    const i = attempt++;
    if (i === 3) {
      await new Promise((resolve) => setTimeout(resolve, 1700));
      return route.fulfill({ json: { rows: legacy.rows } }).catch(() => {});
    }
    return route.fulfill({
      status: [200, 429, 503][i] || 502,
      body: "{broken",
    });
  });
  await page.locator("#request").fill(legacy.text);
  await page.getByLabel("Use Gemini").check();
  for (let i = 0; i < 4; i++) {
    if (i) await page.getByRole("button", { name: "Edit request" }).click();
    await expect(page.locator("#request")).toHaveValue(legacy.text);
    await page.getByRole("button", { name: "Review request" }).click();
    if (i) await page.getByRole("dialog").getByRole("button", { name: "Replace review" }).click();
    await expect(page.locator("#work")).toContainText("Gemini unavailable");
    if (!i)
      await page.getByRole("button", { name: "Add to checklist" }).click();
    await expect(page.locator("#findings")).toContainText("Included");
  }
  expect(attempt).toBe(4);
});
test("28 reset cancels pending review, offline local mode needs no request", async ({
  page,
  context,
}) => {
  await page.route("**/api/capabilities", (route) =>
    route.fulfill({ json: { gemini: true } }),
  );
  await open(page);
  let requests = 0;
  await page.route("**/api/review", async (route) => {
    requests++;
    await new Promise((resolve) => setTimeout(resolve, 3000));
    await route.fulfill({ json: { rows: legacy.rows } }).catch(() => {});
  });
  await page.locator("#request").fill(legacy.text);
  await page.getByLabel("Use Gemini").check();
  const pending = page.waitForRequest("**/api/review");
  await page.locator("#request").press("Control+Enter");
  await pending;
  await page.getByRole("button", { name: "New brief", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Clear editor" }).click();
  await context.setOffline(true);
  await page.locator("#request").fill("Make a poster.");
  await page.locator("#request").press("Control+Enter");
  await expect(page.locator("#findings")).toContainText("poster");
  await page.waitForTimeout(3200);
  expect(requests).toBe(1);
  await expect(page.locator("#findings")).not.toContainText("logo");
});

test("Gemini recovers after a failed capability check without sending the draft", async ({page,context}) => {
  let checks = 0, calls = 0;
  await page.route("**/api/capabilities", route => ++checks === 1
    ? route.abort() : route.fulfill({json:{gemini:true}}));
  await page.route("**/api/review", route => { calls++; return route.abort(); });
  await page.goto(process.env.BASE_URL || "http://127.0.0.1:3000");
  await expect.poll(() => checks).toBeGreaterThan(0);
  await page.locator("#request").fill("Design a logo.");
  await context.setOffline(true);
  await expect(page.locator("form")).toContainText("offline");
  await context.setOffline(false);
  await expect(page.getByLabel("Use Gemini")).toBeVisible();
  await expect(page.getByLabel("Use Gemini")).not.toBeChecked();
  await expect(page.locator("#request")).toHaveValue("Design a logo.");
  expect(calls).toBe(0);
});

test("a slow startup cannot leave visible input outside the review state", async ({ page }) => {
  let resume;
  const gate = new Promise(resolve => { resume = resolve; });
  await page.route("**/_next/static/**/*.js*", async route => {
    await gate;
    await route.continue();
  });
  const request = page.locator("#request");
  try {
    await page.goto(origin, { waitUntil: "commit" });
    await expect(request).toBeVisible();
    await expect(request).not.toBeEditable();
  } finally {
    resume();
  }
  await expect(request).toBeEditable({ timeout: 15000 });
  await request.fill("Build a website.");
  await expect(page.getByRole("button", { name: "Review request", exact: true })).toBeEnabled();
  await request.press("Control+Enter");
  await expect(page.locator("#findings")).toContainText("website");
});
