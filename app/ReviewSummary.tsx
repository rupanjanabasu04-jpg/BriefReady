import type { Review } from "./decisions";
import { insights } from "./insights";

export function ReviewSummary({ review }: { review: Review }) {
  const { score, passed, checks, label, alerts } = insights(review);
  const open = alerts.filter((a) => a.severity !== "Resolved").length;
  return (
    <div className="insights">
      <details>
        <summary data-help="Readiness">
          <span>Brief readiness · {score}%</span>
          <progress aria-label="Brief completeness" value={score} max={100} />
          {label}
        </summary>
        <p>
          {passed} of {checks.length} relevant checks passed. This measures
          completeness, not feasibility.
        </p>
        <ul>
          {checks.map((c) => (
            <li key={c.name}>
              <strong>
                {c.pass ? "✓ " : "○ "}
                {c.name}
              </strong>
              {!c.pass && " · " + c.hint}
            </li>
          ))}
        </ul>
      </details>
      {!!alerts.length && (
        <details>
          <summary data-help="Risk alerts">
            Risk alerts · {open ? open + " open" : "Resolved"}
          </summary>
          {alerts.map((a) => (
            <div className="risk" key={a.severity + a.question}>
              <strong className={a.severity}>{a.severity}</strong> {a.title} ·{" "}
              {a.why}
              <blockquote>
                {a.quotes.map((q) => "“" + q + "”").join(" · ")}
              </blockquote>
              <span>
                {a.severity === "Resolved" ? "Answered · " : "Ask · "}
                {a.question}
              </span>
            </div>
          ))}
        </details>
      )}
    </div>
  );
}
