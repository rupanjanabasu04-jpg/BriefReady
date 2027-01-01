import Dexie from "dexie";
import { createReview, type Legacy, type Review } from "./decisions";
import type { Snapshot } from "./briefs";
export type { Review } from "./decisions";
let lastRead: string | undefined;
const db = new Dexie("briefready-workspace");
db.version(1).stores({ drafts: "id" });
function drafts() {
  // Keep the original review shape so older saved reviews remain readable.
  return db.table<
    {
      id: string;
      stamp?: string;
      value?: Review | Legacy;
      request?: string;
      reply?: string;
    },
    string
  >("drafts");
}
export async function readDraft(): Promise<Snapshot | undefined> {
  const current = await drafts().get("active");
  lastRead = current?.stamp;
  if (current) {
    const review =
      !current.value || current.value.version === 2
        ? current.value
        : createReview(current.value);
    return {
      text: current.request ?? review?.text ?? "",
      reply: current.reply ?? "",
      review,
    };
  }
  const old = localStorage.getItem("briefready");
  if (!old) return;
  const data = JSON.parse(old);
  if (!data.rows) return { text: data.text, reply: "" };
  const review = createReview({ ...data, approved: data.approved ?? [] });
  const snapshot = { text: review.text, reply: "", review };
  await writeDraft(snapshot);
  localStorage.removeItem("briefready");
  return snapshot;
}
export async function writeDraft(snapshot?: Snapshot) {
  const table = drafts();
  const stamp = snapshot ? crypto.randomUUID() : undefined;
  await db.transaction("rw", table, async () => {
    const stored = await table.get("active");
    if (stored?.stamp !== lastRead) throw new Error("STALE_DRAFT");
    if (snapshot)
      await table.put({
        id: "active",
        stamp,
        value: snapshot.review,
        request: snapshot.text,
        reply: snapshot.reply,
      });
    else await table.delete("active");
  });
  lastRead = stamp;
  if (!snapshot) localStorage.removeItem("briefready");
}
