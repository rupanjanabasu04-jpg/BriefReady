import { expect, test } from "vitest";
import { listBriefs, saveBrief } from "../app/briefs";

function store() {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
    clear: () => map.clear(),
  };
}
const data = { text: "Website", reply: "" };
test("isolates legacy data and keeps unreadable entries intact", () => {
  const storage = store();
  storage.setItem("briefready", "legacy");
  storage.setItem("briefready:brief:v1:broken", "{");
  const saved = saveBrief(storage, " Project ", data);
  expect(saved.name).toBe("Project");
  expect(listBriefs(storage)).toEqual({ items: [saved], unreadable: 1 });
  expect(storage.getItem("briefready")).toBe("legacy");
  expect(storage.getItem("briefready:brief:v1:broken")).toBe("{");
});
test("prevents stale updates and keeps same-name copies separate", () => {
  const storage = store();
  const old = saveBrief(storage, "A", data);
  const copy = saveBrief(storage, "A", data);
  saveBrief(storage, "B", data, old);
  expect(() => saveBrief(storage, "C", data, old)).toThrow("STALE_BRIEF");
  expect(storage.getItem(copy.key)).toBe(copy.raw);
  expect(
    listBriefs(storage)
      .items.map((x) => x.name)
      .sort(),
  ).toEqual(["A", "B"]);
});
test("failed saves leave the original intact", () => {
  const storage = store();
  const old = saveBrief(storage, "A", data);
  storage.setItem = () => {
    throw new Error("full");
  };
  expect(() => saveBrief(storage, "New", data, old)).toThrow("full");
  expect(listBriefs(storage).items).toEqual([old]);
});
