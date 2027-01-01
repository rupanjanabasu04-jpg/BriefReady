import { body, limited } from "../../limits";
import { z } from "zod";
import { propose } from "../../patches";
import { decision, createReview } from "../../decisions";
const input = z.object({
  text: z
    .string()
    .max(10000)
    .refine((s) => !!s.trim()),
  approved: z.array(z.string().max(160)).max(200).default([]),
  revision: z.number().int().nonnegative(),
  reply: z
    .string()
    .max(10000)
    .refine((s) => !!s.trim()),
  replies: z.array(z.string().max(10000)).max(100),
  exclusions: z
    .array(
      z.object({
        id: z.string().max(160),
        sourceId: z.string().regex(/^(request|reply-\d+)$/),
        start: z.number().int().nonnegative(),
        end: z.number().int().nonnegative(),
        status: z.literal("Excluded"),
        key: z.string().max(40),
        quote: z.string().max(10000),
        message: z.string().max(11000),
      }),
    )
    .max(200)
    .default([]),
  rows: z
    .array(
      z.object({
        id: z.string().max(160),
        sourceId: z.string().regex(/^(request|reply-\d+)$/),
        start: z.number().int().nonnegative(),
        end: z.number().int().nonnegative(),
        status: z.enum(["Confirmed", "Missing", "Unclear"]),
        key: z.string().max(40),
        quote: z.string().max(10000),
        message: z.string().max(11000),
      }),
    )
    .max(200),
});
// Stateless preview only. No client messages go to a provider here.
export async function replyRequest(
  req: Request,
  limit:
    | typeof limited
    | ((req: Request, scope: string) => Promise<boolean>) = limited,
) {
  const requestId = crypto.randomUUID();
  const respond = (data: object, status = 200) =>
    Response.json(
      { ...data, requestId },
      { status, headers: { "Cache-Control": "no-store" } },
    );
  if (await limit(req, "reply"))
    return respond({ error: "Too many requests" }, 429);
  if (Number(req.headers.get("content-length")) > 512000)
    return respond({ error: "Too large" }, 413);
  const parsed = input.safeParse(await body(req, 512000));
  if (!parsed.success) return respond({ error: "Invalid preview" }, 400);
  try {
    const { text, reply, rows, revision, replies } = parsed.data;
    const checked = [...rows, ...parsed.data.exclusions].map((d) => {
      const source =
        d.sourceId === "request" ? text : replies[Number(d.sourceId.slice(6))];
      if (typeof source !== "string") throw Error();
      const row = decision(d, source, d.sourceId);
      if (
        row.id !== d.id ||
        row.status !== d.status ||
        row.start !== d.start ||
        row.end !== d.end
      )
        throw Error();
      return row;
    });
    if (new Set(checked.map((d) => d.id)).size !== checked.length)
      throw Error();
    const approved = parsed.data.approved;
    if (
      approved.some(
        (id) =>
          !checked.some(
            (d) =>
              d.id === id &&
              d.key === "task" &&
              d.status === "Confirmed" &&
              !d.duplicate,
          ),
      )
    )
      throw Error();
    const r = createReview({
      text,
      rows: [],
      mode: "Local review",
      edits: {},
      approved: [],
      replies,
    });
    return respond({
      changes: propose(
        {
          ...r,
          approved,
          revision,
          rows: checked.slice(0, rows.length),
          exclusions: checked.slice(rows.length),
        },
        reply,
      ),
    });
  } catch {
    return respond({ error: "Invalid decision reference" }, 400);
  }
}
