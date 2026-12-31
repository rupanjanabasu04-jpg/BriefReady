import Dexie from "dexie";
import { createReview, type Legacy, type Review } from "./decisions";
export type { Review } from "./decisions";
let lastRead: string | undefined;
const db = new Dexie("briefready-workspace");
db.version(1).stores({ drafts: "id" });
function drafts() {
  return db.table<
    { id: string; stamp?: string; value: Review | Legacy },
    string
  >("drafts");
}
export async function readDraft(): Promise<
  Review | { text: string; rows?: never } | undefined
> {
  const current = await drafts().get("active");
  lastRead = current?.stamp;
  if (current)
    return current.value.version === 2
      ? current.value
      : createReview(current.value);
  const old = localStorage.getItem("briefready");
  if (!old) return;
  const data = JSON.parse(old);
  if (!data.rows) return { text: data.text } as Pick<Review, "text">;
  const value = createReview({ ...data, approved: data.approved ?? [] });
  await writeDraft(value);
  localStorage.removeItem("briefready");
  return value;
}
export async function writeDraft(value?: Review) {
  const table = drafts();
  await db.transaction("rw", table, async () => {
    const stored = await table.get("active");
    if (stored?.stamp !== lastRead) throw new Error("STALE_DRAFT");
    const stamp = value ? crypto.randomUUID() : undefined;
    if (value) await table.put({ id: "active", value, stamp });
    else await table.delete("active");
    lastRead = stamp;
  });
  if (!value) localStorage.removeItem("briefready");
}
