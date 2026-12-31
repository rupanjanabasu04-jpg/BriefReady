import type { Review } from "./decisions";
import { applyReply } from "./decisions";
import { replyChanges, type Finding } from "../dist/review";

export type Patch = Finding & {
  targets: string[];
  base: number;
  source: string;
};
export function propose(review: Review, source: string): Patch[] {
  if (!source.trim() || source.length > 10000) return [];
  const all = [...review.rows, ...review.exclusions];
  const ordering = all.filter(
    (d) =>
      !d.duplicate &&
      ((d.key === "condition" && /online ordering/i.test(d.quote)) ||
        /^(?:include )?online ordering(?: at launch)?$/i.test(d.quote) ||
        /^(?:no|exclude|do not include) online ordering(?: at launch)?$/i.test(
          d.quote,
        ) ||
        d.message === "Online ordering excluded at launch"),
  );
  const include = /^include online ordering at launch[.!]?$/i.test(
    source.trim(),
  );
  const exclude =
    /^(?:no online ordering|menu only for launch(?:[.!]\s*we[’']ll take orders by phone)?)[.!]?$/i.test(
      source.trim(),
    );
  if (ordering.length === 1 && (include || exclude)) {
    const old = ordering[0];
    if (
      (include && old.status === "Confirmed") ||
      (exclude && old.status === "Excluded")
    )
      return [];
    return [
      {
        source,
        base: review.revision ?? 0,
        targets: [old.id],
        target: old.quote,
        status: include ? "Confirmed" : "Excluded",
        key: include ? "task" : "condition",
        quote: source.trim().split(/[.!]/)[0],
        message: include
          ? "Include online ordering"
          : "Online ordering excluded at launch",
      },
    ];
  }
  return replyChanges(review.rows, source).flatMap((item) => {
    if (item.target) return [];
    const targets = review.rows.filter((d) => d.key === item.key);
    if (
      !targets.length ||
      targets.some((d) => d.status === item.status && d.quote === item.quote) ||
      !source.includes(item.quote) ||
      source.indexOf(item.quote) !== source.lastIndexOf(item.quote)
    )
      return [];
    return [
      {
        ...item,
        targets: targets.map((d) => d.id),
        base: review.revision ?? 0,
        source,
      },
    ];
  });
}
export function acceptPatch(review: Review, patch: Patch, source: string) {
  if (source !== patch.source || patch.base !== (review.revision ?? 0))
    return review;
  const current = propose(review, source).find(
    (p) =>
      p.key === patch.key &&
      p.quote === patch.quote &&
      p.status === patch.status &&
      p.targets.length === patch.targets.length &&
      p.targets.every((id, i) => id === patch.targets[i]),
  );
  if (!current) return review;
  const { targets, base, source: reply, ...item } = current;
  const next = applyReply(review, item, reply, targets);
  return next === review ? review : { ...next, revision: base + 1 };
}

export type ReplyUndo = { before: Review; targets: string[] };

// Only undo the last reply. Preserve later manual decisions, ticks and excerpts.
export function undoReply(r: Review, { before, targets }: ReplyUndo): Review {
  if (r.replies.length !== before.replies.length + 1) return r;
  const source = "reply-" + before.replies.length;
  const application = [...r.rows, ...r.exclusions].find(
    (d) => d.sourceId === source,
  );
  if (!application) return r;
  const restore = (current: Review["rows"], old: Review["rows"]) => {
    const retained = current.filter((d) => d.sourceId !== source);
    old.forEach((d, i) => {
      if (targets.includes(d.id)) retained.splice(i, 0, d);
    });
    return retained;
  };
  const amendments = { ...r.amendments };
  delete amendments[application.id];
  return {
    ...r,
    amendments,
    rows: restore(r.rows, before.rows),
    exclusions: restore(r.exclusions, before.exclusions),
    replies: before.replies,
    approved: r.approved.filter((id) => id !== application.id),
    completed: r.completed.filter((id) => id !== application.id),
    rejected: r.rejected.filter((id) => id !== application.id),
  };
}
