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
  return replyChanges(review.rows, source).flatMap((item) => {
    const targets = review.rows.filter((d) =>
      item.target
        ? d.key === "condition" && d.quote === item.target
        : d.key === item.key,
    );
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
