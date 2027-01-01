import { expect, it } from "vitest";
import { analyze, requestError } from "../dist/review";
import {
  addConfirmed,
  createReview,
  generate,
  tasks,
  questions,
  chooseDeadline,
  change,
} from "../app/decisions";
import { acceptPatch, propose, undoReply, deferPatch } from "../app/patches";
import { insights, readinessLabel } from "../app/insights";
const review = (text: string) =>
  createReview({
    text,
    mode: "Local",
    rows: analyze(text),
    replies: [],
    edits: {},
    approved: [],
  });
const agreed = (text: string) => addConfirmed(review(text));
const requests = [
  ["Need a portfolio site", "portfolio site"],
  [
    "Create a business website with a contact form",
    "business website|contact form",
  ],
  ["Build an online store without login", "online store"],
  ["Build a five-page website with a contact form.", "website|contact form"],
  ["Add a booking form", "booking form"],
  ["Make a product page", "product page"],
  ["Create a menu page with opening hours", "menu page|opening hours"],
  ["Create a landing page", "landing page"],
  ["I need a dashboard and search bar", "dashboard|search bar"],
  ["Design an Android app", "Android app"],
  ["Build an iOS app with push notifications", "iOS app|push notifications"],
  ["Mobile app with live chat", "Mobile app|live chat"],
  ["Create a web app with order tracking", "web app|order tracking"],
  ["Make an app with customer accounts", "app|customer accounts"],
  ["Logo", "Logo"],
  ["Design three logo concepts", "three logo concepts"],
  ["Design a logo for my website", "logo"],
  ["Make two logos and a brand guide", "two logos|brand guide"],
  ["Create a business card. I already have a logo.", "business card"],
  ["Poster for our launch", "Poster"],
  ["Create five posters by Friday", "five posters"],
  ["Make a poster for ₹1,500.", "poster"],
  ["Make a brochure with 2 revisions.", "brochure"],
  ["Design an infographic", "infographic"],
  ["Create an illustration", "illustration"],
  ["Make 4 Instagram posts", "4 Instagram posts"],
  ["Create a LinkedIn carousel", "LinkedIn carousel"],
  ["Design two Facebook posts", "two Facebook posts"],
  ["Social media posts", "Social media posts"],
  ["Make a YouTube short", "YouTube short"],
  ["Can you make an Instagram post for our shop by Friday?", "Instagram post"],
  [
    "I need five Instagram posts and two promotional videos.",
    "five Instagram posts|two promotional videos",
  ],
  ["Edit my wedding video", "Edit my wedding video"],
  ["Trim the footage", "Trim the footage"],
  ["Video editing", "Video editing"],
  ["Add subtitles", "subtitles"],
  ["Edit two clips by 4 June", "Edit two clips"],
  ["Write an article on solar energy", "Write an article on solar energy"],
  ["Write a blog post by 3 June", "Write a blog post"],
  ["Draft a newsletter", "Draft a newsletter"],
  ["Proofread my report", "Proofread my report"],
  ["Write the website copy", "Write the website copy"],
  ["Script for a launch", "Script"],
  ["Create a 12-slide presentation", "12-slide presentation"],
  ["Make a pitch deck", "pitch deck"],
  ["PPT", "PPT"],
  ["Prepare a slide deck for sales", "slide deck"],
  ["Design 8 slides", "8 slides"],
  ["Need a flyer and a poster", "flyer|poster"],
  ["Build a website. We supply the copy. No checkout.", "website"],
];
it.each(requests)("extracts exact work from %s", (text, expected) => {
  const r = review(text);
  expect(requestError(text, analyze(text))).toBe("");
  expect(
    r.rows
      .filter((d) => d.key === "task" && d.status === "Confirmed")
      .map((d) => d.quote)
      .join("|"),
  ).toBe(expected);
  for (const d of [...r.rows, ...r.exclusions])
    expect(text.slice(d.start, d.end)).toBe(d.quote);
  expect(new Set(questions(r)).size).toBe(questions(r).length);
  expect(tasks(r)).toEqual([]);
});
it.each([
  "",
  " ",
  "12345",
  "💬",
  "Hello",
  "Raina Dey",
  "qwerty abc",
  "*#@",
  "a".repeat(10001),
  "Hi there!",
  "একটি লোগো",
  "नमस्ते",
  "Necesito un logo",
  "Thanks",
  "How are you?",
])("rejects invalid input %#", (text) => {
  expect(requestError(text, analyze(text))).toBeTruthy();
});
const cases = [
  ["Build a website", "Launch on 9 March.", "date", ""],
  [
    "Create an app. Launch 10 March.",
    "Launch on 15 March.",
    "date",
    "Deadline changed",
  ],
  ["Make a website.", "Use five pages.", "pages", ""],
  [
    "Make a five-page website.",
    "Use eight pages.",
    "pages",
    "Quantity increased",
  ],
  ["Make a five-page website.", "Use 3 pages.", "pages", ""],
  ["Build a website.", "We supply the copy.", "copy", ""],
  ["Make a logo.", "Done when the team agrees.", "done", ""],
  ["Make a logo.", "Also add two posters.", "task", "Additional work"],
  [
    "Make a website. No online payments.",
    "Include online payments.",
    "task",
    "Previously excluded",
  ],
  [
    "Make a website with a contact form.",
    "Remove the contact form.",
    "task",
    "",
  ],
  [
    "Make a website. We supply the copy.",
    "You write the copy.",
    "task",
    "Responsibility changed",
  ],
  ["Create two posters.", "Make five posters.", "task", "Quantity increased"],
  ["Design a logo. Budget is flexible.", "Budget is ₹15,000.", "budget", ""],
  ["Design a poster. Revisions included.", "Two revisions.", "revisions", ""],
  [
    "Build a website. Launch on 8 May.",
    "Deadline postponed.",
    "date",
    "Deadline changed",
  ],
  [
    "Build a website. Maybe add live chat.",
    "Add live chat.",
    "task",
    "Additional work",
  ],
  ["Make a logo.", "We will provide images.", "images", ""],
  [
    "Make a 5-page website.",
    "Add customer accounts.",
    "task",
    "Additional work",
  ],
  [
    "Write an article.",
    "Please add an infographic.",
    "task",
    "Additional work",
  ],
  ["Design a presentation.", "Also add a flyer.", "task", "Additional work"],
];
it.each(cases)("from %s preview %s", (text, source, key, warning) => {
  const r = agreed(text);
  const before = generate(r);
  const [p] = propose(r, source);
  expect(p?.key).toBe(key);
  expect(p.expansion ?? "").toBe(warning);
  expect(source.includes(p.quote)).toBe(true);
  for (const state of ["pending", "rejected"] as const)
    expect(generate(deferPatch(r, p, state))).toEqual(before);
  const next = acceptPatch(r, p, source);
  expect(next.replies).toEqual([source]);
  expect(generate(next)).not.toEqual(before);
  expect(propose(next, source)).toEqual([]);
  expect(acceptPatch(next, p, source)).toBe(next);
  const undone = undoReply(next, { before: r, targets: p.targets });
  expect(generate(undone)).toEqual(before);
  expect(insights(undone)).toEqual(insights(r));
});
it.each([
  "Thank you!",
  "Keep the contact form.",
  "Add a contact form.",
  "Use 5 pages.",
  "Launch on 3 May.",
  "Maybe add live chat.",
  "Do we need checkout?",
  "We already have a logo.",
  "Do not add payments.",
  "I will send the logo.",
])("no scope expansion for %s", (reply) => {
  expect(
    propose(
      agreed("Build a five-page website with a contact form. Launch on 3 May."),
      reply,
    ).filter((p) => p.expansion),
  ).toEqual([]);
});
it("keeps the three additions independent", () => {
  let r = agreed("Build a five-page website with a contact form.");
  const reply =
    "Also add online payments, customer accounts and order tracking.";
  for (const [i, q] of [
    "online payments",
    "customer accounts",
    "order tracking",
  ].entries()) {
    const list = propose(r, reply);
    expect(list).toHaveLength(3 - i);
    expect(list[0].quote).toBe(q);
    expect(tasks(r)).toHaveLength(2 + i);
    r = acceptPatch(r, list[0], reply);
  }
  expect(tasks(r)).toHaveLength(5);
});
it("explains readiness through approval, date selection and sign-off", () => {
  const initial = review("Design a logo. Launch on 3 May. Launch on 5 May.");
  expect(insights(initial).score).toBe(0);
  const r = addConfirmed(initial);
  expect(insights(r).score).toBe(50);
  expect(
    insights(r).alerts.filter((a) => a.severity === "Conflict"),
  ).toHaveLength(1);
  const selected = chooseDeadline(
    r,
    r.rows.find((d) => d.key === "date")!,
  );
  expect(insights(selected).score).toBe(75);
  expect(insights(selected).alerts[0].severity).toBe("Resolved");
  const source = "Done when the director approves.";
  const next = acceptPatch(selected, propose(selected, source)[0], source);
  expect(insights(next).score).toBe(100);
  expect(insights(next).checks).toHaveLength(4);
  expect(insights(change(next, tasks(next)[0], "reject")).score).toBeLessThan(
    100,
  );
});
it("uses the stated readiness bands", () => {
  expect([0, 39, 40, 69, 70, 89, 90, 100].map(readinessLabel)).toEqual([
    "Needs clarification",
    "Needs clarification",
    "Partially complete",
    "Partially complete",
    "Nearly ready",
    "Nearly ready",
    "Ready for final review",
    "Ready for final review",
  ]);
});
it("keeps flexible prices out of agreed details and quotes each risk once", () => {
  const r = agreed(
    "Design a poster within three days. Budget around ₹5,000. Revisions included. Maybe a flyer later.",
  );
  const a = insights(r).alerts;
  expect(a.map((d) => d.title)).toEqual(
    expect.arrayContaining([
      "Check turnaround",
      "Budget",
      "Revision limit",
      "Conditional work",
    ]),
  );
  expect(a.every((d) => d.quotes.length && d.why && d.question)).toBeTruthy();
  expect(generate(r)[1].split("To be confirmed")[0]).not.toContain("₹5,000");
  expect(insights(agreed("Logo")).alerts).toEqual([]);
});
it("keeps a definite task alongside an optional one", () => {
  expect(
    tasks(agreed("I need a logo and maybe a poster later.")).map(
      (x) => x.quote,
    ),
  ).toEqual(["logo"]);
});
it.each(["Make a logo. No logo.", "Add online payments. No payments."])(
  "prioritises contrary evidence for %s",
  (text) => {
    const r = agreed(text);
    expect(tasks(r)).toHaveLength(0);
    expect(
      insights(r).alerts.find((a) => a.severity === "Conflict")?.quotes,
    ).toHaveLength(2);
  },
);
it("keeps exact dates, amounts and tasks independent", () => {
  const r = agreed("Build a website with a budget of ₹5000 by 4 June.");
  expect(
    r.rows
      .filter((x) => x.key === "budget" || x.key === "date")
      .map((x) => x.quote),
  ).toEqual(["₹5000", "4 June"]);
  expect(
    review("Design a logo. Our budget is ₹10,000 or $120.").rows.find(
      (x) => x.key === "budget",
    )?.status,
  ).toBe("Unclear");
});
it("distinguishes polite requests from inquiries", () => {
  const r = agreed("Design a website.");
  expect(propose(r, "Can you add online payments?")[0]?.expansion).toBe(
    "Additional work",
  );
  expect(propose(r, "Is online payment possible?")).toEqual([]);
});
it("validates approved IDs in stateless scope previews", async () => {
  const { replyRequest } = await import("../app/api/reply/handler");
  const r = agreed("Build a website.");
  const check = (approved: string[]) =>
    replyRequest(
      new Request("https://example.test/api/reply", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          text: r.text,
          rows: r.rows,
          approved,
          revision: 0,
          replies: [],
          reply: "Also add login.",
        }),
      }),
      async () => false,
    );
  expect((await (await check(r.approved)).json()).changes[0].expansion).toBe(
    "Additional work",
  );
  expect((await check(["invented"])).status).toBe(400);
});
it("separates a kept item from additional work in the same reply", () => {
  const r = agreed("Make a website with a contact form.");
  const patches = propose(
    r,
    "Keep the contact form but also add order tracking.",
  );
  expect(patches.map((p) => p.quote)).toEqual(["order tracking"]);
});
it("does not match app inside an unrelated exclusion", () => {
  expect(
    tasks(agreed("Make an app. No Apple branding.")).map((d) => d.quote),
  ).toEqual(["app"]);
});

it.each([
  ["Edit two clips by 4 June", "Edit two clips", "4 June"],
  ["Write a blog post by 3 June", "Write a blog post", "3 June"],
])("separates both action and deadline quotes in %s", (text, task, date) => {
  const { rows } = review(text);
  expect(rows.find(row => row.key === "task")?.quote).toBe(task);
  expect(rows.find(row => row.key === "date")?.quote).toBe(date);
});

it.each([
  ["Need a logo with no website.", "logo", "no website"],
  ["We need a website with no login.", "website", "no login"],
  ["Create an app with no online payments.", "app", "no online payments"],
])("keeps work before an inline exclusion in %s", (text, task, excluded) => {
  const result = agreed(text);
  expect(tasks(result).map(row => row.quote)).toEqual([task]);
  expect(result.exclusions.map(row => row.quote)).toEqual([excluded]);
});

it("keeps a negated request out of the checklist", () => {
  expect(tasks(agreed("Do not build a website with no login."))).toEqual([]);
});

it("recognizes matching page counts without hiding actual conflicts", () => {
  const same = review("Make a five-page website. Use 5 pages.");
  expect(same.rows.filter(row => row.key === "pages")).toMatchObject([
    { status: "Confirmed", quote: "five-page" },
  ]);
  const conflict = review("Make a five-page website. Use 8 pages.");
  expect(conflict.rows.filter(row => row.key === "pages").map(row => row.status))
    .toEqual(["Unclear", "Unclear"]);
});

it("applies a ten-page answer only after approval and supports undo", () => {
  const before = agreed("Build a website.");
  const reply = "10 pages";
  const changes = propose(before, reply);
  expect(changes).toHaveLength(1);
  expect(changes[0].key).toBe("pages");
  expect(generate(before)[2]).toContain("How many pages");
  const after = acceptPatch(before, changes[0], reply);
  expect(generate(after)[1]).toContain(reply);
  expect(generate(after)[2]).not.toContain("How many pages");
  expect(generate(after)[2]).toContain("Who will supply");
  expect(generate(undoReply(after, { before, targets: changes[0].targets }))).toEqual(generate(before));
});
