import { label, tasks, type Review } from "./decisions";
import type { Patch } from "./patches";
const names: Record<string, string> = {
  pages: "Page count",
  date: "Deadline",
  copy: "Text owner",
  images: "Asset owner",
  task: "Deliverable",
  done: "Sign-off",
  budget: "Budget",
  revisions: "Revision limit",
  condition: "Condition",
};
export function Comparison({
  review: r,
  changes,
  approve,
  decide,
  reopen,
}: {
  review: Review;
  changes: Patch[];
  approve: (p: Patch) => void;
  decide: (p: Patch, state: "pending" | "rejected") => void;
  reopen: (item: NonNullable<Review["deferred"]>[number]) => void;
}) {
  const warnings = changes.filter((p) => p.expansion);
  const extra = warnings.filter(
    (p) => p.expansion === "Additional work",
  ).length;
  const agreed = tasks(r);
  const unchanged = agreed.filter(
    (d) => !changes.some((p) => p.targets.includes(d.id)),
  );
  return (
    <>
      {!!warnings.length && (
        <div className="scopeAlert" role="status">
          <strong data-help="Scope changes">
            {extra
              ? "Potential scope expansion detected"
              : "Check changes to scope"}
          </strong>
          {extra > 0 && (
            <p>
              {extra} additional{" "}
              {extra === 1 ? "feature requested" : "features requested"}.
            </p>
          )}
          {!!agreed.length && (
            <details>
              <summary>Agreed work · {agreed.length}</summary>
              {agreed.map((d) => (
                <p key={d.id}>
                  “{d.quote}”{r.amendments[d.id] && " · " + label(r, d)}
                </p>
              ))}
            </details>
          )}
          <p>
            <em>Suggested reply</em>
          </p>
          <p>
            Thanks for the update. Before I change the brief, could we confirm
            whether the budget or deadline should change too?
          </p>
        </div>
      )}
      {changes.map((p) => {
        const prior = [...r.rows, ...r.exclusions].filter((d) =>
          p.targets.includes(d.id),
        );
        return (
          <article className="comparison" key={p.key + p.quote}>
            <strong data-help="Comparison">
              {p.kind} · {names[p.key] ?? p.key}
            </strong>
            {p.expansion && <div className="warningText">{p.expansion}</div>}
            <dl>
              <dt>Before</dt>
              <dd>
                {prior.length
                  ? prior
                      .map(
                        (d) =>
                          (d.status === "Excluded" ? "Excluded · " : "") +
                          (d.quote ? "“" + d.quote + "”" : "Not specified"),
                      )
                      .join(" / ")
                  : "Outside agreed work"}
              </dd>
              <dt>After</dt>
              <dd>
                {p.status === "Excluded"
                  ? "Excluded · "
                  : p.status === "Unclear"
                    ? "Unconfirmed · "
                    : p.key === "task"
                      ? "Requested · "
                      : ""}
                “{p.quote}”
              </dd>
            </dl>
            <div className="actions">
              <button onClick={() => approve(p)}>Approve</button>
              <button onClick={() => decide(p, "pending")}>Keep pending</button>
              <button onClick={() => decide(p, "rejected")}>
                Reject change
              </button>
            </div>
          </article>
        );
      })}
      {!!changes.length && !!unchanged.length && (
        <details>
          <summary>
            Unchanged · {unchanged.length} approved{" "}
            {unchanged.length === 1 ? "task" : "tasks"}
          </summary>
          {unchanged.map((d) => (
            <p key={d.id}>{label(r, d)}</p>
          ))}
        </details>
      )}
      {!!r.deferred?.length && (
        <details>
          <summary>Pending and rejected · {r.deferred.length}</summary>
          {r.deferred.map((d, i) => (
            <div className="pausedChange" key={i}>
              <p>
                {d.state === "pending" ? "Pending" : "Rejected"} · “{d.quote}”
              </p>
              <button onClick={() => reopen(d)}>Review again</button>
            </div>
          ))}
        </details>
      )}
    </>
  );
}
