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
  await expect(page.locator("#draft")).toHaveValue(/You mentioned 10 March and 1 March/);
});
test("approve, edit, reject, recover and copy exact checklist and questions", async ({
  page,
  context,
}) => {
  const origin = process.env.BASE_URL || "http://localhost:3000";
  await context.grantPermissions(["clipboard-read", "clipboard-write"], {
    origin,
  });
  await page.goto(origin);
  await page.waitForLoadState("networkidle");
  const button = (name) => page.getByRole("button", { name, exact: true });
  const draft = page.locator("#draft");
  await page
    .locator("#request")
    .fill("Build a modern website. Maybe a blog later. No payments.");
  await button("Review request").click();
  await button("Add to checklist").click();
  await button("Edit").click();
  await page.getByLabel("Task wording").fill("Bakery website");
  await button("Save edit").click();
  await button("Brief").click();
  await expect(draft).not.toHaveValue(/Bakery website/);
  await button("Review").click();
  await button("Reject").click();
  await button("Restore rejected task").click();
  await button("Add to checklist").click();
  await button("Brief").click();
  await page.getByRole("checkbox", { name: /Bakery website/ }).check();
  await expect(draft).toHaveValue(/☑ Bakery website \(manually edited\)/);
  await expect(draft).toHaveValue(/Outside scope\nNo payments/);
  await page.getByLabel("Remember draft").check();
  await page.waitForFunction(async () => {
    const db = await new Promise((resolve) => {
      const req = indexedDB.open("briefready-workspace");
      req.onsuccess = () => resolve(req.result);
    });
    return new Promise((resolve) => {
      const q = db.transaction("drafts").objectStore("drafts").get("active");
      q.onsuccess = () => {
        db.close();
        resolve(q.result?.value.completed?.length === 1);
      };
    });
  });
  await page.reload();
  await button("Brief").click();
  await expect(draft).toHaveValue(/☑ Bakery website/);
  for (const tab of ["brief", "questions"]) {
    if (tab === "questions") {
      await button("Questions").click();
      expect((await draft.inputValue()).split("\n")).toHaveLength(5);
      await button("Show all 6").click();
      await expect(draft).toHaveValue(/6\. /);
      await draft.focus();
      await draft.press("Control+Home");
      await button("Move question down").click();
      await expect(draft).toHaveValue(/^1\. Should/);
    }
    const text = (await draft.inputValue()) + "\n\nEdited ✎\nLine two";
    if (tab === "brief") await button("Edit").click();
    await draft.fill(text);
    await button("Copy " + tab).click();
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .toBe(tab === "brief" ? text : "Hi, before I start, could you confirm these?\n\n" + text + "\n\nThank you");
  }
  await page.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async () => {
          throw Error("denied");
        },
      },
    }),
  );
  await button("Copy questions").click();
  await expect(page.getByRole("status")).toHaveText(/Text selected/);
  expect(
    await draft.evaluate((n) =>
      n.value.slice(n.selectionStart, n.selectionEnd),
    ),
  ).toBe(await draft.inputValue());
});
test("mobile quote return, partial clarification and withdrawal", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(process.env.BASE_URL || "http://localhost:3000");
  await page.waitForLoadState("networkidle");
  const click = (name) => page.getByRole("button", { name }).click();
  await click(/Try an example/);
  await click(/Review request/);
  const quote = page.getByRole("button", { name: /“contact form”/ });
  await quote.click();
  await expect(page.locator("#source mark")).toBeFocused();
  await click(/Back to finding/);
  await expect(quote).toBeFocused();
  for (const reply of [
    "Launch on 1 March. We’ll supply the copy.",
    "The launch date is no longer confirmed.",
  ]) {
    await page.locator("#reply").fill(reply);
    await click(/Preview changes/);
    await page
      .locator(".paper article")
      .filter({ hasText: /1 March/ })
      .getByRole("button", { name: "Approve" })
      .click();
    await click(/^Questions$/);
    await expect(page.locator("#draft")).toHaveValue(/Who will supply/);
    if (reply.startsWith("The"))
      await expect(page.locator("#draft")).toHaveValue(
        /Which date should we use instead/,
      );
    else await expect(page.locator("#draft")).not.toHaveValue(/Which date/);
  }
});
