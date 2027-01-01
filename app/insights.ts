import { scopeIncludes } from "../dist/review";
import {
  clashes,
  dateGroup,
  dateQuestion,
  tasks,
  type Decision,
  type Review,
} from "./decisions";

const fields = {
  date: ["Deadline", "An unclear delivery date makes scheduling difficult."],
  milestone: ["Milestone", "The review sequence needs a clear date."],
  pages: ["Page count", "The number of pages affects the workload."],
  budget: ["Budget", "The amount may change what can be included."],
  revisions: ["Revision limit", "An open revision count can add work."],
  copy: ["Text owner", "Missing text can delay delivery."],
  images: ["Asset owner", "Missing files can delay delivery."],
  owner: ["Responsibility", "The work may be assigned twice or overlooked."],
  condition: ["Conditional work", "This may change the agreed work."],
  task: ["Deliverable", "The checklist needs one clear instruction."],
  style: ["Style", "Different interpretations can mean extra revisions."],
  done: ["Sign-off", "A shared acceptance test makes handover clearer."],
  other: ["Scope", "The requested outcome is uncertain."],
};
export type Alert = {
  title: string;
  why: string;
  quotes: string[];
  question: string;
  severity: "Conflict" | "Clarify" | "Resolved";
};
export function readinessLabel(score: number) {
  return score < 40
    ? "Needs clarification"
    : score < 70
      ? "Partially complete"
      : score < 90
        ? "Nearly ready"
        : "Ready for final review";
}
const tight =
  /\b(?:asap|quickly|urgent|today|tonight|tomorrow|(?:in|within) (?:\d+ hours?|one day|two days|three days|[123] days?))\b/i;
export function insights(r: Review) {
  const included = tasks(r);
  const active = r.rows.filter((d) => !r.rejected.includes(d.id));
  const checks: { name: string; pass: boolean; hint: string }[] = [];
  const check = (name: string, pass: boolean, hint: string) =>
    checks.push({ name, pass, hint });
  check(
    "Approved work",
    !!included.length,
    "Approve at least one deliverable.",
  );
  const scope = active.filter((d) =>
    ["task", "scope", "condition", "other", "pages", "style"].includes(d.key),
  );
  const unresolved = scope.find((d) => d.status !== "Confirmed");
  check(
    "Scope",
    !!included.length &&
      !unresolved &&
      scope.every((d) => d.key !== "task" || included.includes(d)),
    unresolved?.message || "Approve or reject the remaining tasks.",
  );
  for (const key of [
    "date",
    "done",
    "copy",
    "images",
    "owner",
    "budget",
    "revisions",
    "milestone",
  ] as const) {
    const rows = active.filter((d) => d.key === key);
    if (!rows.length && key !== "date" && key !== "done") continue;
    check(
      fields[key][0],
      rows.length > 0 && rows.every((d) => d.status === "Confirmed"),
      rows.find((d) => d.status !== "Confirmed")?.message ||
        "Confirm this detail.",
    );
  }
  const alerts = new Map<string, Alert>();
  for (const d of [...active, ...r.exclusions]) {
    const [label, why] = fields[d.key as keyof typeof fields] ?? fields.other;
    const add = (
      severity: Alert["severity"],
      title: string,
      question: string,
      rows: Decision[],
      reason = why,
    ) => {
      const key = severity + question;
      const quotes = [
        ...new Set([
          ...(alerts.get(key)?.quotes ?? []),
          ...rows.map((x) => x.quote).filter(Boolean),
        ]),
      ];
      alerts.set(key, { severity, title, question, quotes, why: reason });
    };
    if (d.resolved && d.status !== "Unclear") {
      add(
        "Resolved",
        label,
        d.resolved,
        [d],
        "This answer closes the earlier question.",
      );
      continue;
    }
    if (d.status === "Confirmed" || d.status === "Excluded") continue;
    if (d.status === "Missing" && !["copy", "images", "owner"].includes(d.key))
      continue;
    const conflicts = clashes(r, dateGroup(d));
    const conflicting =
      d.message.startsWith("Conflicting") ||
      (d.key === "task" &&
        r.exclusions.some((e) => scopeIncludes(e.quote, d.quote)));
    const evidence =
      d.key === "task" && conflicting
        ? [d, ...r.exclusions.filter((e) => scopeIncludes(e.quote, d.quote))]
        : [d];
    const urgent = d.key === "date" && tight.test(d.quote);
    add(
      conflicting ? "Conflict" : "Clarify",
      urgent ? "Check turnaround" : label,
      conflicts.length > 1
        ? dateQuestion(conflicts)
        : conflicting && d.key === "task"
          ? "Should we include “" + d.quote + "” or keep it out?"
          : d.message,
      conflicts.length > 1
        ? conflicts
        : d.status === "Missing"
          ? active.filter((x) => x.key === "task").slice(0, 1)
          : evidence,
      urgent ? "A short turnaround may leave little time for feedback." : why,
    );
  }
  const passed = checks.filter((c) => c.pass).length;
  const score = Math.round((100 * passed) / checks.length);
  return {
    score,
    passed,
    checks,
    label: readinessLabel(score),
    alerts: [...alerts.values()],
  };
}
