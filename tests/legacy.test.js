import { test, vi } from "vitest";
test("all original review and reply regression cases", () => {
  const assert = require("node:assert/strict");
  const { analyze, outputs } = require("../dist/review");
  const example =
    "Build a modern website quickly. We need a contact form but no online payments. Launch by 10 March. Actually, we need it by 1 March.";
  const rows = analyze(example);
  assert.deepEqual(
    rows.filter((r) => r.status === "Confirmed").map((r) => r.quote),
    ["website", "contact form"],
  );
  assert.equal(outputs(rows)[1].split("\n").length, 5);
  assert.equal(rows.filter((r) => r.status === "Excluded").length, 1);
  assert.equal(
    rows.filter((r) => r.key === "date" && r.status === "Confirmed").length,
    0,
  );
  for (const row of rows)
    if (row.status !== "Missing") assert.ok(example.includes(row.quote));
  const logo = outputs(
    analyze("Design three logo concepts. Supply SVG files. No website."),
  );
  assert.match(logo[0], /☐ three logo concepts/);
  assert.doesNotMatch(logo[1], /pages/);
  assert.doesNotMatch(
    outputs(analyze("Maybe add booking later if approved"))[0],
    /☐/,
  );
  assert.match(
    outputs(analyze("No checkout, but include a pricing page."))[0],
    /☐ pricing page/,
  );
  assert.equal(
    analyze("Send wireframes 2 May. Launch 12 May.").filter(
      (r) => r.status === "Unclear",
    ).length,
    0,
  );
  assert.equal(
    analyze("Launch on 1 March. We’ll provide the copy.").filter(
      (r) => r.status === "Confirmed",
    ).length,
    2,
  );
  console.log("Review regression checks passed");
  assert.match(logo[1], /deliver the work/);
  const { replyChanges, mergeDraftEdits } = require("../dist/review");
  assert.doesNotMatch(
    outputs(analyze("Could we add online payments?"))[0],
    /☐/,
  );
  assert.equal(
    analyze("Launch 10 March or 1 March").some((r) => r.status === "Confirmed"),
    false,
  );
  const changes = replyChanges(
    rows,
    "Launch on 1 March. We will provide the copy.",
  );
  assert.equal(changes.length, 2);
  const revised = rows
    .filter((r) => r.key !== "date")
    .concat(changes.find((r) => r.key === "date"));
  const edited = outputs(rows)[0] + "\nKeep this custom note";
  const updated = mergeDraftEdits({ 1: edited }, rows, revised);
  assert.match(updated[1], /Launch on 1 March/);
  assert.match(updated[1], /Keep this custom note/);
  assert.doesNotMatch(updated[1], /Which date/);
  assert.match(updated[1], /Who will supply/);
  assert.equal(replyChanges(rows, "Launch 1 March or 4 March").length, 0);
  assert.equal(replyChanges(rows, "Who will provide the copy?").length, 0);
  const menu = analyze(
    "Make a menu. Maybe add online ordering later. Launch date TBD.",
  );
  assert.equal(
    replyChanges(menu, "Menu only for launch.")[0].status,
    "Excluded",
  );
  assert.equal(
    replyChanges(menu, "Include online ordering at launch.")[0].key,
    "task",
  );
  assert.equal(replyChanges(menu, "Maybe, let’s see").length, 0);
  assert.equal(
    analyze("Review designs on 3 May. Launch on 8 May.").filter(
      (r) => r.status === "Unclear",
    ).length,
    0,
  );
  assert.ok(analyze("Add a menu page.").some((r) => r.quote === "menu page"));
  assert.ok(
    analyze("Customers can view prices without signing in.").some(
      (r) => r.key === "task" && r.quote.endsWith("view prices"),
    ),
  );
  assert.ok(analyze("Add a logo. Add a logo.").some((r) => r.duplicate));
});
const assert = require("node:assert/strict");
const review = require("../legacy/review");
async function run(text, items) {
  const response = {
    setHeader() {},
    status(value) {
      this.code = value;
      return this;
    },
    end() {
      return this;
    },
    json(data) {
      this.data = data;
      return this;
    },
  };
  vi.stubGlobal("fetch", async () => ({
    ok: true,
    json: async () => ({
      candidates: [{ content: { parts: [{ text: JSON.stringify(items) }] } }],
    }),
  }));
  return review({ method: "POST", body: { text } }, response);
}
test("Gemini server contract with simulated responses", async () => {
  vi.stubEnv("GEMINI_API_KEY", "");
  assert.equal((await run("Test")).code, 503);
  process.env.GEMINI_API_KEY = "test-only";
  assert.equal((await run(" ".repeat(4))).code, 400);
  assert.equal((await run("x".repeat(10001))).code, 400);
  const task = {
    key: "task",
    status: "Confirmed",
    quote: "poster",
    question: "",
  };
  assert.equal(
    (await run("Make a poster", [task])).data.rows[0].quote,
    "poster",
  );
  assert.equal((await run("Make a site", [task])).code, 502);
  assert.equal((await run("Make a site", {})).code, 502);
  const excluded = await run("No poster", [task]);
  assert.deepEqual(
    excluded.data.rows.map((row) => row.status),
    ["Excluded"],
  );
  const dates = await run("Launch 1 June. Launch 5 June.", [
    { ...task, key: "date", quote: "1 June" },
  ]);
  assert.deepEqual(
    dates.data.rows.map((row) => row.status),
    ["Unclear", "Unclear"],
  );
});
