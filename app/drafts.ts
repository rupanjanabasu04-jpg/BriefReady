import Dexie from "dexie";
import { createReview, type Legacy, type Review } from "./decisions";
export type { Review } from "./decisions";
const db = new Dexie("briefready-workspace");
db.version(1).stores({ drafts: "id" });
function drafts() {
  return db.table<{ id: string; value: Review | Legacy }, string>("drafts");
}
export async function readDraft(): Promise<
  Review | { text: string; rows?: never } | undefined
> {
  const current = await drafts().get("active");
  if (current)
    return current.value.version === 2
      ? current.value
      : createReview(current.value);
  const old = localStorage.getItem("briefready");
  if (!old) return;
  const data = JSON.parse(old);
  if (!data.rows) return { text: data.text } as Pick<Review, "text">;
  const value = createReview({ ...data, approved: [] });
  await writeDraft(value);
  localStorage.removeItem("briefready");
  return value;
}
export async function writeDraft(value?: Review) {
  if (value) await drafts().put({ id: "active", value });
  else {
    await drafts().delete("active");
    localStorage.removeItem("briefready");
  }
}
