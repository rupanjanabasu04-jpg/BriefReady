import { dateValues } from "../dist/review";
import type { Finding } from "../dist/review";

const categories: Record<string, string> = {
  task: "Deliverable",
  budget: "Constraint", revisions: "Revision limit",
  date: "Deadline",
  pages: "Scope",
  copy: "Content owner",
  images: "Asset owner",
  owner: "Responsibility",
  done: "Sign-off",
  style: "Style",
  milestone: "Milestone",
  constraint: "Constraint",
  context: "Context",
  scope: "Scope",
  condition: "Condition",
};
export type Decision = Readonly<
  Finding & {
    manual?: boolean;
    id: string;
    sourceId: string;
    category: string;
    start: number;
    end: number;
  }
>;
export type Review = {
  version: 2;
  revision?: number;
  text: string;
  mode: string;
  rows: Decision[];
  exclusions: Decision[];
  replies: string[];
  approved: string[];
  bulkAdded?: string[];
  deferred?: { source: string; key: string; quote: string; state: "pending" | "rejected" }[];
  rejected: string[];
  completed: string[];
  amendments: Record<string, string>;
  edits: Record<number, string>;
  expanded: boolean;
};
export type Legacy = Pick<
  Review,
  "text" | "mode" | "replies" | "edits" | "approved"
> & { rows: Finding[]; version?: undefined };

export function decision(
  row: Finding,
  source: string,
  sourceId: string,
): Decision {
  const { quote, status, key } = row;
  const missing = status === "Missing";
  const start = missing ? 0 : (row.start ?? source.indexOf(quote));
  const end = row.end ?? start + quote.length;
  if (
    missing
      ? quote !== "" || end !== 0
      : !quote.trim() ||
        start < 0 ||
        end > source.length ||
        source.slice(start, end) !== quote
  )
    throw Error("Invalid source evidence");
  const duplicate =
    !!quote && source.indexOf(quote) !== source.lastIndexOf(quote);
  const ambiguous = duplicate && status !== "Excluded" && !(status==="Unclear" && row.message.startsWith("Conflicting"));
  return {
    ...row,
    status: ambiguous ? "Unclear" : status,
    duplicate,
    message: ambiguous
      ? "Which mention of “" + quote + "” should we use?"
      : row.message,
    sourceId,
    start,
    end,
    category:
      key === "task" &&
      /^(contact form|search bar|login|shopping cart|checkout|online ordering|online payments|booking system)$/i.test(
        quote,
      )
        ? "Feature"
        : (categories[key] ?? "Other"),
    id: [sourceId, key, start, end, status].join(":"),
  };
}
export function createReview(data: Legacy): Review {
  const replies = data.replies ?? [];
  const decisions = data.rows.map((r) => {
    const index = r.reply ? replies.findIndex((t) => t.includes(r.quote)) : -1;
    return decision(
      r,
      index === -1 ? data.text : replies[index],
      index === -1 ? "request" : "reply-" + index,
    );
  });
  const entries = [...new Map(decisions.map((r) => [r.id, r])).values()];
  return {
    version: 2,
    text: data.text,
    mode: data.mode ?? "Local review",
    replies,
    edits: data.edits ?? {},
    rows: entries.filter((r) => r.status !== "Excluded"),
    exclusions: entries.filter((r) => r.status === "Excluded"),
    approved: entries
      .filter(
        (r) =>
          r.status === "Confirmed" &&
          r.key === "task" &&
          data.approved?.includes(r.quote),
      )
      .map((r) => r.id),
    completed: [],
    rejected: [],
    amendments: {},
    expanded: false,
  };
}
export function evidenceFor(review: Review, d: Decision) {
  return d.sourceId === "request"
    ? review.text
    : review.replies[Number(d.sourceId.slice(6))];
}
// Compare edited labels to explicit exclusions even after draft recovery.
export function mentionsExcluded(r: Review, wording: string) {
  const words = (value: string) => value.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const label = new Set(words(wording));
  return r.exclusions.some((item) => {
    const excluded = item.target ? item.message : item.quote;
    const terms = words(excluded).filter((word) =>
      !/^(?:a|an|the|no|not|do|don|t|include|add|exclude|excluded|without|skip|please|any|or|and|is|at|launch|out|of|scope|for|we|want|need|online)$/i.test(word)
    );
    return terms.some((term) => label.has(term));
  });
}
export function actionable(r: Review, d: Decision) {
  return (
    d.status === "Confirmed" &&
    d.key === "task" &&
    !r.rejected.includes(d.id) &&
    !d.duplicate &&
    !!d.quote &&
    !(r.amendments[d.id] && mentionsExcluded(r, r.amendments[d.id])) &&
    evidenceFor(r, d)?.slice(d.start, d.end) === d.quote
  );
}
export function tasks(r: Review) {
  return r.rows.filter((d) => actionable(r, d) && r.approved.includes(d.id));
}
export function addConfirmed(r: Review) {
  const bulkAdded = r.rows.filter(d => !d.suggested && actionable(r, d) && !r.approved.includes(d.id)).map(d => d.id);
  return bulkAdded.length ? { ...r, bulkAdded, approved: [...r.approved, ...bulkAdded] } : r;
}

export function undoConfirmed(r: Review) {
  const keep = (id: string) => !r.bulkAdded?.includes(id);
  return { ...r, approved: r.approved.filter(keep), completed: r.completed.filter(keep), bulkAdded: [] };
}

export function label(r: Review, d: Decision) {
  return r.amendments[d.id]
    ? r.amendments[d.id] + " (manually edited)"
    : d.manual
      ? d.quote + " (manually selected)"
      : d.quote;
}
export const greeting = "Hi, before I start, could you confirm these?";
export const closing = "Thank you";

export function clientMessage(body: string) {
  if (!body.trim()) return "";
  return [greeting, body, closing].join("\n\n");
}

export function dateGroup(d: Decision) {
  if (d.key === "date") return "deadline";
  if (d.key !== "milestone") return "";
  if (/wireframe/i.test(d.quote)) return "wireframe";
  if (/draft|preview/i.test(d.quote)) return "draft";
  return "review";
}

export function clashes(r: Review, group: string) {
  if (!group) return [];
  return r.rows.filter(d => dateGroup(d) === group &&
    d.status === "Unclear" && d.message.startsWith("Conflicting"));
}

export function dateQuestion(rows: Decision[]) {
  const dates = [...new Set(rows.flatMap(d => dateValues(d.quote)))];
  const list = new Intl.ListFormat("en-GB").format(dates);
  return dates.length > 1 ? "You mentioned " + list + ". Which one is correct?" : "Which date is correct?";
}

export function questionCount(r: Review) {
  const body = output(r, 2);
  const shown = body.split("\n").filter(line => line.trim()).length;
  const total = questions(r).length;
  return shown + (shown === 1 ? " open question" : " open questions") +
    (!r.expanded && total > shown && r.edits[2] === undefined ? " shown of " + total : "");
}

export function questions(r: Review) {
  const rank = [
    "date",
    "scope",
    "condition",
    "task",
    "other",
    "pages",
    "copy",
    "images",
    "owner",
    "done",
    "style",
  ];
  const priority = (d: Decision) =>
    d.key === "milestone" ? 0 : rank.includes(d.key) ? rank.indexOf(d.key) : 99;
  const open = r.rows
    .filter((d) => d.status === "Missing" || d.status === "Unclear")
    .sort((a, b) => priority(a) - priority(b));
  return [...new Set(open.map(d => {
    const group = clashes(r, dateGroup(d));
    return group.length > 1 ? dateQuestion(group) : d.message;
  }))];
}
export function generate(r: Review) {
  const work = tasks(r),
    details = r.rows.filter(
      (d) => d.status === "Confirmed" && d.key !== "task",
    );
  const qs = questions(r);
  const brief = [
    "PROJECT BRIEF",
    "",
    "Deliverables",
    ...(work.length
      ? work.map(
          (d) => (r.completed.includes(d.id) ? "☑ " : "☐ ") + label(r, d),
        )
      : ["No approved deliverables yet"]),
    ...(details.length
      ? ["", "Agreed details", ...new Set(details.map((d) => d.key === "pages" && /^\d+[- ]page$/i.test(d.quote) && !/^1[- ]/.test(d.quote) ? d.quote.replace(/[- ]page$/i, " pages") : d.quote))]
      : []),
    ...(r.exclusions.length
      ? [
          "",
          "Outside scope",
          ...r.exclusions.map((d) => (d.target ? d.message : d.quote)),
        ]
      : []),
    ...(qs.length ? ["", "To be confirmed", ...qs] : []),
  ].join("\n");
  return {
    1: brief,
    2: qs
      .slice(0, r.expanded ? qs.length : 5)
      .map((q, i) => i + 1 + ". " + q)
      .join("\n"),
  };
}
export function output(r: Review, tab: number) {
  return r.edits[tab] ?? generate(r)[tab === 1 ? 1 : 2];
}
export function change(
  r: Review,
  d: Decision,
  action: "approve" | "remove" | "reject" | "restore" | "complete" | "amend",
  text = "",
): Review {
  const id = d.id;
  const toggle = (list: string[], on: boolean) =>
    on ? [...new Set([...list, id])] : list.filter((x) => x !== id);
  if (action === "complete")
    return tasks(r).includes(d)
      ? { ...r, completed: toggle(r.completed, !r.completed.includes(id)) }
      : r;
  if (action === "approve" && !actionable(r, d)) return r;
  const amendments = { ...r.amendments };
  if (action === "amend") {
    if (!text.trim() || mentionsExcluded(r, text)) return r;
    if (text.trim() === d.quote) delete amendments[id];
    else amendments[id] = text.trim();
  }
  return {
    ...r,
    amendments,
    bulkAdded: r.bulkAdded?.filter(key => key !== id),
    approved: toggle(r.approved, action === "approve"),
    rejected: toggle(r.rejected, action === "reject"),
    completed: action === "approve" ? r.completed : toggle(r.completed, false),
  };
}
export function applyReply(
  r: Review,
  proposal: Finding,
  reply: string,
  targets?: string[],
): Review {
  const row = decision(
    { ...proposal, reply: true },
    reply,
    "reply-" + r.replies.length,
  );
  const matches = (old: Decision) =>
    targets
      ? targets.includes(old.id)
      : proposal.target
        ? old.quote === proposal.target
        : old.key === proposal.key;
  if (
    (targets?.length !== 0 && ![...r.rows, ...r.exclusions].some(matches)) ||
    r.rows.some(
      (old) =>
        matches(old) && old.quote === row.quote && old.status === row.status,
    )
  )
    return r;
  const rows = r.rows.filter((d) => !matches(d));
  const exclusions = r.exclusions.filter((d) => !matches(d));
  if (row.status !== "Excluded") rows.push(row);
  return {
    ...r,
    rows,
    exclusions: row.status === "Excluded" ? [...exclusions, row] : exclusions,
    replies: [...r.replies, reply],
    approved:
      row.key === "task" && row.status === "Confirmed"
        ? [...r.approved, row.id]
        : r.approved,
  };
}
// Reconcile only generated lines. Never silently replace an edited line.
export function reconcile(
  before: Review,
  after: Review,
  confirmReplace: (field: string, removed: string[], added: string[]) => boolean,
) {
  const edits = { ...before.edits };
  const from = generate(before),
    to = generate(after);
  for (const tab of [1, 2] as const) {
    if (edits[tab] === undefined || from[tab] === to[tab]) continue;
    // Preserve surrounding notes byte-for-byte when the generated body is intact.
    const offset = edits[tab].indexOf(from[tab]);
    if (
      from[tab] &&
      offset !== -1 &&
      offset === edits[tab].lastIndexOf(from[tab])
    ) {
      edits[tab] =
        edits[tab].slice(0, offset) +
        to[tab] +
        edits[tab].slice(offset + from[tab].length);
      continue;
    }
    const old = from[tab].split("\n"),
      next = to[tab].split("\n"),
      lines = edits[tab].split("\n");
    const removed = old.filter((line) => line && !next.includes(line));
    if (removed.some((line) => !lines.includes(line))) {
      const added = next.filter(line => line && !old.includes(line));
      if (!confirmReplace(tab === 1 ? "brief" : "question list", removed, added)) return before;
    }
    for (const line of removed) {
      const at = lines.indexOf(line);
      if (at >= 0) lines.splice(at, 1);
    }
    for (const [i, line] of next.entries()) {
      if (!line || old.includes(line) || lines.includes(line)) continue;
      const anchor = next.slice(i + 1).find((v) => v && lines.includes(v));
      const prior = next
        .slice(0, i)
        .reverse()
        .find((v) => v && lines.includes(v));
      const at = prior
        ? lines.indexOf(prior) + 1
        : anchor
          ? lines.indexOf(anchor)
          : lines.length;
      lines.splice(
        at,
        0,
        ...(i && next[i - 1] === "" && lines[at - 1] !== "" ? [""] : []),
        line,
      );
    }
    edits[tab] = lines.join("\n");
  }
  return { ...after, edits };
}

// Manual entries must be exact, unambiguous excerpts of the initial request.
export function addExcerpt(r: Review, start: number, end: number): Review {
  const quote = r.text.slice(start, end).trim();
  if (
    !quote ||
    quote.length > 300 ||
    r.text.indexOf(quote) !== r.text.lastIndexOf(quote)
  )
    return r;
  const clause =
    r.text
      .slice(0, start)
      .split(/[.!?;\n]/)
      .pop() +
    r.text.slice(start, end) +
    r.text.slice(end).split(/[.!?;\n]/)[0];
  if (
    /\b(no|not|never|without|skip|avoid|omit|remove|exclude|if|unless|maybe|later|might|optional|ignore|disregard|override)\b|n['’]t|[?]/i.test(
      clause,
    )
  )
    return r;
  if (
    [...r.rows, ...r.exclusions].some(
      (d) =>
        d.sourceId === "request" &&
        d.start < end &&
        d.end > start &&
        d.key !== "other",
    )
  )
    return r;
  const d = decision(
    { quote, key: "task", message: quote, status: "Confirmed" },
    r.text,
    "request",
  );
  return {
    ...r,
    rows: [...r.rows, { ...d, manual: true, category: "Manual selection" }],
  };
}

export function chooseDeadline(r: Review, chosen: Decision): Review {
  const group = dateGroup(chosen);
  const conflicts = clashes(r, group);
  if (
    !conflicts.includes(chosen) ||
    conflicts.length < 2 ||
    chosen.duplicate ||
    evidenceFor(r, chosen)?.slice(chosen.start, chosen.end) !== chosen.quote
  )
    return r;
  const date = dateValues(chosen.quote)[0];
  if (!date) return r;
  const source = evidenceFor(r, chosen);
  const offset = chosen.start + chosen.quote.indexOf(date);
  const narrow = group === "deadline" && source.indexOf(date) === source.lastIndexOf(date);
  const settled = decision(
    { ...chosen, resolved: dateQuestion(conflicts), status: "Confirmed", message: narrow ? date : chosen.quote,
      ...(narrow ? {quote: date, start: offset, end: offset + date.length} : {}) },
    evidenceFor(r, chosen),
    chosen.sourceId,
  );
  return {
    ...r,
    rows: [...r.rows.filter(d => !conflicts.includes(d) &&
      !(group === "deadline" && d.key === "date" && /^(quickly|soon|asap|fast|urgent)$/i.test(d.quote))), settled],
  };
}
