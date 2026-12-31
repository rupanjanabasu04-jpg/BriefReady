import { expect, it } from "vitest";
import { analyze } from "../dist/review";
import {
  addExcerpt,
  chooseDeadline,
  createReview,
  generate,
  tasks,
} from "../app/decisions";
import { acceptPatch, propose } from "../app/patches";
import { POST as extract } from "../app/api/review/route";
import { POST as preview } from "../app/api/reply/route";
import { body, limited } from "../app/limits";

function review(text: string) {
  return createReview({
    text,
    rows: analyze(text),
    mode: "Local",
    replies: [],
    approved: [],
    edits: {},
  });
}
function request(data: unknown) {
  return new Request("https://example.test/", {
    method: "POST",
    body: JSON.stringify(data),
  });
}
it("allows a reviewed reversal and keeps both sources", () => {
  let r = review("Make a menu. Maybe add online ordering later.");
  for (const reply of [
    "Menu only for launch.",
    "Include online ordering at launch.",
  ]) {
    const proposals = propose(r, reply);
    expect(proposals).toHaveLength(1);
    r = acceptPatch(r, proposals[0], reply);
    expect(propose(r, reply)).toEqual([]);
  }
  expect(r.exclusions).toHaveLength(0);
  expect(r.replies).toHaveLength(2);
  expect(generate(r)[1]).toContain("☐ Include online ordering");
  expect(
    propose(r, "No online ordering. Include online ordering at launch."),
  ).toEqual([]);
});
it("can reopen an initial ordering exclusion without changing other exclusions", () => {
  const r = review("Make a menu. No online ordering. No login.");
  const reply = "Include online ordering at launch.";
  const next = acceptPatch(r, propose(r, reply)[0], reply);
  expect(next.exclusions.map((x) => x.quote)).toEqual(["No login"]);
  expect(tasks(next)).toHaveLength(1);
});
it("requires precise manual evidence and a separate approval", () => {
  const r = review("Draw a sundial. No gallery. Maybe add a clock.");
  const next = addExcerpt(r, 7, 14);
  expect(next.rows.at(-1)?.quote).toBe("sundial");
  expect(tasks(next)).toEqual([]);
  for (const term of ["clock", "gallery"]) {
    const i = r.text.indexOf(term);
    expect(addExcerpt(r, i, i + term.length)).toBe(r);
  }
});
it("bounds undeclared bodies and malformed JSON", async () => {
  expect(await body(request({ text: "ééé" }), 14)).toBeNull();
  expect(
    (
      await extract(
        new Request("https://example.test", { method: "POST", body: "{" }),
      )
    ).status,
  ).toBe(400);
});
it("throttles by operation and returns a real 429", async () => {
  const r = request({});
  expect(limited(r, "separate", 1)).toBe(false);
  expect(limited(r, "separate", 1)).toBe(true);
  let response;
  for (let i = 0; i < 31; i++) response = await preview(request({}));
  expect(response?.status).toBe(429);
});
it("selects only the chosen date without touching the source", () => {
  const r = review("Launch on 3 May. Launch on 8 May.");
  const next = chooseDeadline(
    r,
    r.rows.find((d) => d.quote.includes("8 May"))!,
  );
  expect(generate(next)[1]).toContain("8 May");
  expect(generate(next)[1]).not.toContain("3 May");
  expect(next.text).toBe(r.text);
});
it("handles a menu-only clarification with a phone order note", () => {
  const r = review("Make a menu. Maybe add online ordering later.");
  const message = "Menu only for launch. We’ll take orders by phone.";
  expect(propose(r, message)[0]).toMatchObject({
    status: "Excluded",
    quote: "Menu only for launch",
  });
});
