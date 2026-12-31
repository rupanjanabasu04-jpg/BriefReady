import Dexie from "dexie";
import type { Finding } from "../dist/review";
export type Review = {
  text: string;
  rows: Finding[];
  edits: Record<number, string>;
  replies: string[];
  approved: string[];
  mode: string;
};
const db = new Dexie("briefready-workspace");
db.version(1).stores({ drafts: "id" });
function drafts() {
  return db.table<{ id: string; value: Review }, string>("drafts");
}
export async function readDraft(): Promise<
  Review | { text: string; rows?: never } | undefined
> {
  const current = await drafts().get("active");
  if (current) return current.value;
  const old = localStorage.getItem("briefready");
  if (!old) return;
  const data = JSON.parse(old);
  if (!data.rows) return { text: data.text } as Pick<Review, "text">;
  const value: Review = { ...data, approved: [] };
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
