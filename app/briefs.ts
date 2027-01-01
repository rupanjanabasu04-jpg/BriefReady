import { z } from "zod";
import type { Review } from "./decisions";

const prefix = "briefready:brief:v1:";
const strings = z.array(z.string());
const decision = z.looseObject({
  id: z.string(),
  sourceId: z.string(),
  category: z.string(),
  key: z.string(),
  quote: z.string(),
  message: z.string(),
  status: z.enum(["Confirmed", "Unclear", "Missing", "Excluded"]),
  start: z.number(),
  end: z.number(),
});
const review: z.ZodType<Review> = z.looseObject({
  version: z.literal(2),
  text: z.string(),
  mode: z.string(),
  revision: z.number().optional(),
  expanded: z.boolean(),
  rows: z.array(decision),
  exclusions: z.array(decision),
  replies: strings,
  approved: strings,
  bulkAdded: strings.optional(),
  deferred: z.array(z.object({source:z.string(),key:z.string(),quote:z.string(),state:z.enum(["pending","rejected"])})).optional(),
  rejected: strings,
  completed: strings,
  amendments: z.record(z.string(), z.string()),
  edits: z.record(z.string(), z.string()),
});
const schema = z.object({
  name: z.string().trim().min(1).max(100),
  updated: z.number(),
  text: z.string(),
  review: review.optional(),
  reply: z.string(),
});
export type Snapshot = { text: string; review?: Review; reply: string };
export type Brief = z.infer<typeof schema> & { key: string; raw: string };

export function listBriefs(storage: Storage) {
  const items: Brief[] = [];
  let unreadable = 0;
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!key?.startsWith(prefix)) continue;
    const raw = storage.getItem(key);
    if (raw === null) continue;
    try {
      items.push({ ...schema.parse(JSON.parse(raw)), key, raw });
    } catch {
      unreadable++;
    }
  }
  return { items: items.sort((a, b) => b.updated - a.updated), unreadable };
}

export function checkVersion(storage: Storage, item: Brief) {
  if (storage.getItem(item.key) !== item.raw) throw new Error("STALE_BRIEF");
}

export function saveBrief(
  storage: Storage,
  name: string,
  data: Snapshot,
  previous?: Brief,
): Brief {
  const value = schema.parse({
    text: data.text,
    review: data.review,
    reply: data.reply,
    name,
    updated: Date.now(),
  });
  const raw = JSON.stringify(value);
  const key = previous?.key ?? prefix + crypto.randomUUID();
  if (previous) checkVersion(storage, previous);
  storage.setItem(key, raw);
  return { ...value, key, raw };
}

// Restore the exact saved version without overwriting a newer copy.
export function restoreBrief(storage: Storage, item: Brief) {
  if (storage.getItem(item.key) !== null) throw new Error("STALE_BRIEF");
  storage.setItem(item.key, item.raw);
}
