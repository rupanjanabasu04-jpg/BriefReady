import { DB } from "./test-db.mjs";
import { sharedLimit } from "./quota.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import worker from "./output/server/index.js";
const get = (path, data) =>
  worker.fetch(
    new Request(
      "https://example.org" + path,
      data ? { method: "POST", body: JSON.stringify(data) } : {},
    ),
    { DB },
  );
const html = await (await get("/")).text();
assert.equal(html, readFileSync(".next/server/app/index.html", "utf8"));
for (const [, path] of html.matchAll(
  /(?:src|href)="(\/_next\/static\/[^"]+)"/g,
)) {
  const result = await get(path);
  assert.equal(result.status, 200, path);
  assert.deepEqual(
    Buffer.from(await result.arrayBuffer()),
    readFileSync(".next/" + path.slice(7)),
  );
}
const text = "Design a logo. No website.";
const res = await get("/api/review", { text, mode: "rules" });
assert.equal(res.status, 200);
const { rows } = await res.json();
assert(rows.some((r) => r.quote === "logo"));
const reply = await get("/api/reply", {
  text,
  rows: rows.filter((r) => r.status !== "Excluded"),
  replies: [],
  revision: 0,
  reply: "Launch on 1 May.",
});
assert.equal(reply.status, 200);
assert.equal((await reply.json()).changes[0].key, "date");
assert.equal((await get("/api/review", { text })).status, 503);
assert.equal((await get("/.env")).status, 404);
console.log(
  "Worker page, referenced assets, rule review, reply, absent credentials and private path checks passed",
);
assert.deepEqual(await (await get("/api/capabilities")).json(), {
  gemini: false,
});
const now = Date.now();
const results = await Promise.all(
  Array.from({ length: 10 }, () =>
    sharedLimit(DB, "example", "provider", 8, now),
  ),
);
assert.equal(results.filter((x) => !x).length, 8);
assert.equal(await sharedLimit(DB, "example", "reply", 8, now), false);
assert.equal(
  await sharedLimit(DB, "example", "provider", 8, now + 60000),
  false,
);
const badDb = await worker.fetch(
  new Request("https://example.org/api/review", { method: "POST", body: "{}" }),
  {},
);
assert.equal(badDb.status, 503);
console.log(
  "Shared counters, expiry, route isolation and storage failure passed",
);
