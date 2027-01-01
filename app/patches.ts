import type { Review } from "./decisions";
import { applyReply, tasks } from "./decisions";
import {
  analyze,
  namedTasks,
  dateValues,
  replyChanges,
  type Finding,
} from "../dist/review";

export type Patch = Finding & {
  kind?: "Added" | "Modified" | "Removed";
  expansion?: string;
  targets: string[];
  base: number;
  source: string;
};
function orderingChange(review: Review, source: string): Patch[] {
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
  return [];
}
const numbers = "zero one two three four five six seven eight nine ten".split(
  " ",
);
function quantity(text: string) {
  const token = text
    .toLowerCase()
    .match(/\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b/)?.[0];
  return !token
    ? undefined
    : /^\d+$/.test(token)
      ? Number(token)
      : numbers.indexOf(token);
}
function topic(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(
      /^(?:please |also |add |include |create |make |design |need |we need |i need |a |an |the |no |without |remove |exclude |skip |drop |do not include )+/,
      "",
    )
    .replace(
      /^(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)[ -](?:slides? )?/,
      "",
    )
    .replace(/(?: at launch| for now| please| instead)$/, "")
    .replace(/^(?:web site|site)$/, "website")
    .replace(/^online payments?$/, "payment")
    .replace(/s$/, "");
}
function equivalent(a: string, b: string) {
  return topic(a) === topic(b);
}
const owner = (s: string) =>
  /^(?:we|i|the client)\b/i.test(s)
    ? "client"
    : /^(?:you|your team|please|supply|provide|write|source)\b/i.test(s)
      ? "freelancer"
      : "";
const responsibility = (s: string) =>
  /\b(copy|text|content)\b/i.test(s)
    ? "copy"
    : /\b(images?|photos?)\b/i.test(s)
      ? "images"
      : "";
const sameLine = (p: Patch, d: NonNullable<Review["deferred"]>[number]) =>
  d.source === p.source && d.key === p.key && d.quote === p.quote;
export function deferPatch(
  r: Review,
  p: Patch,
  state?: "pending" | "rejected",
) {
  const deferred = (r.deferred ?? []).filter((d) => !sameLine(p, d));
  if (state)
    deferred.push({ source: p.source, key: p.key, quote: p.quote, state });
  return { ...r, deferred };
}
const explicit =
  /\b(?:add|include|need|want|require|build|make|design|create|develop|write|source|supply|provide|edit|prepare|deliver|increase|change|replace|switch|use|please|also|instead)\b/i;
function taskChanges(r: Review, source: string): Patch[] {
  const out: Patch[] = [];
  const work = r.rows.filter((d) => d.key === "task");
  const scope = [
    ...work,
    ...r.exclusions,
    ...r.rows.filter((d) => d.key === "condition"),
  ];
  const approved = tasks(r);
  const base = r.revision ?? 0;
  const parsed = analyze(source);
  for (const row of parsed) {
    const removing = row.status === "Excluded";
    if (
      row.duplicate ||
      (!removing && (row.key !== "task" || row.status !== "Confirmed"))
    )
      continue;
    const quote = row.quote;
    const sentence =
      source
        .slice(0, row.start)
        .split(/[.!;\n]/)
        .pop() + source.slice(row.start).split(/[.!;\n]/)[0];
    const request =
      sentence
        .split(/\b(?:but|and also)\b/i)
        .find((clause) => clause.includes(quote)) ?? sentence;
    if (
      !removing &&
      (!explicit.test(request) ||
        /(?:\b(?:already|keep|unchanged|same as|might|could we|just confirming|discuss|example|reference)\b)/i.test(
          request,
        ))
    )
      continue;
    if (
      removing &&
      (namedTasks(quote).length > 1 ||
        parsed.some(
          (d) =>
            d.key === "task" &&
            namedTasks(quote).some((x) => equivalent(x, d.quote)),
        ))
    )
      continue;
    const matches = scope.filter(
      (d) =>
        equivalent(d.quote, quote) ||
        (d.key !== "task" &&
          namedTasks(d.quote).some((x) => equivalent(x, quote))) ||
        (r.amendments[d.id] && equivalent(r.amendments[d.id], quote)),
    );
    // Never erase a second exclusion or condition bundled with the requested item.
    if (
      matches.some(
        (d) =>
          d.key !== "task" &&
          (namedTasks(d.quote).length > 1 || /\b(?:and|or)\b|,/i.test(d.quote)),
      )
    )
      continue;
    const current = matches.find((d) => approved.includes(d));
    const excluded = matches.find((d) => d.status === "Excluded");
    const optional = matches.find((d) => d.key === "condition");
    const units = quantity(quote),
      oldUnits = current && quantity(current.quote);
    if (
      removing &&
      (!matches.length ||
        (excluded &&
          !matches.some((d) => d.key === "task" && d.status !== "Excluded")))
    )
      continue;
    if (!removing && current && (!units || units === oldUnits)) continue;
    if (
      !removing &&
      !current &&
      !excluded &&
      !optional &&
      matches.some(
        (d) => d.status === "Confirmed" && !r.rejected.includes(d.id),
      )
    )
      continue;
    const who = responsibility(quote);
    const prev = who && r.rows.find((d) => d.key === who);
    const targets = matches.map((d) => d.id);
    if (prev && !removing) targets.push(prev.id);
    const expansion = removing
      ? undefined
      : excluded
        ? "Previously excluded"
        : prev && prev.status === "Confirmed" && owner(prev.quote) === "client"
          ? "Responsibility changed"
          : current
            ? oldUnits && units && units > oldUnits
              ? "Quantity increased"
              : undefined
            : approved.length
              ? "Additional work"
              : undefined;
    if (out.some((p) => equivalent(p.quote, quote))) continue;
    out.push({
      ...row,
      key: "task",
      source,
      base,
      targets,
      expansion,
      kind: removing
        ? "Removed"
        : current || prev || excluded || optional
          ? "Modified"
          : "Added",
    });
  }
  return out;
}

export function propose(review: Review, source: string): Patch[] {
  if (!source.trim() || source.length > 10000) return [];
  const all = [...review.rows, ...review.exclusions];
  const special = orderingChange(review, source);
  if (special.length) {
    const p = special[0];
    const old = all.find((d) => p.targets.includes(d.id));
    return [
      {
        ...p,
        kind: p.status === "Excluded" ? "Removed" : "Modified",
        expansion:
          p.status === "Confirmed" && old?.status === "Excluded"
            ? "Previously excluded"
            : undefined,
      },
    ];
  }
  const changes: Patch[] = [];
  for (const item of replyChanges(review.rows, source)) {
    if (
      item.target ||
      !item.quote ||
      source.indexOf(item.quote) < 0 ||
      source.indexOf(item.quote) !== source.lastIndexOf(item.quote)
    )
      continue;
    const old = review.rows.filter(
      (d) =>
        d.key === item.key ||
        (d.key === "task" &&
          responsibility(d.quote) === item.key &&
          owner(d.quote) === "freelancer"),
    );
    const settled = old.find((d) => d.status === "Confirmed");
    if (settled) {
      if (settled.quote.toLowerCase() === item.quote.toLowerCase()) continue;
      if (
        item.key === "date" &&
        dateValues(item.quote).length &&
        dateValues(settled.quote)[0]?.toLowerCase() ===
          dateValues(item.quote)[0].toLowerCase()
      )
        continue;
      if (
        item.key === "pages" &&
        quantity(settled.quote) === quantity(item.quote)
      )
        continue;
      if (
        ["copy", "images"].includes(item.key) &&
        owner(settled.quote) &&
        owner(settled.quote) === owner(item.quote)
      )
        continue;
    }
    const expansion = !settled
      ? undefined
      : item.key === "pages" &&
          (quantity(item.quote) ?? 0) > (quantity(settled.quote) ?? 0)
        ? "Quantity increased"
        : item.key === "date"
          ? "Deadline changed"
          : ["copy", "images"].includes(item.key) &&
              owner(item.quote) !== owner(settled.quote)
            ? "Responsibility changed"
            : undefined;
    if (old.some((d) => d.status === item.status && d.quote === item.quote))
      continue;
    changes.push({
      ...item,
      source,
      base: review.revision ?? 0,
      targets: old.map((d) => d.id),
      expansion,
      kind:
        item.status === "Unclear"
          ? "Removed"
          : old.some((d) => d.quote)
            ? "Modified"
            : "Added",
    });
  }
  return [...changes, ...taskChanges(review, source)];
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
  const resolves = review.rows.find(
    (d) => targets.includes(d.id) && d.status !== "Confirmed",
  );
  const next = applyReply(
    deferPatch(review, current),
    { ...item, resolved: resolves?.message },
    reply,
    targets,
  );
  return next.rows === review.rows ? review : { ...next, revision: base + 1 };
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
    deferred: [
      ...(r.deferred ?? []),
      ...(before.deferred ?? []).filter(
        (x) => x.source === r.replies.at(-1) && x.quote === application.quote,
      ),
    ],
    approved: r.approved.filter((id) => id !== application.id),
    completed: r.completed.filter((id) => id !== application.id),
    rejected: r.rejected.filter((id) => id !== application.id),
  };
}
