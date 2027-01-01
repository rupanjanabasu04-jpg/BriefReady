import { dateValues } from "../dist/review";
import { useState, type RefObject } from "react";
import {
  ArrowUp,
  ArrowDown,
  Check,
  Pencil,
  X,
  Undo2,
  ListChecks,
  Link2,
} from "lucide-react";
import {
  change, actionable, addConfirmed, undoConfirmed, clashes, dateGroup, dateQuestion, questionCount,
  chooseDeadline,
  mentionsExcluded,
  questions,
  label,
  tasks,
  type Review,
  type Decision,
} from "./decisions";

type Props = { review: Review; update: (review: Review) => Promise<boolean> };
export function Findings({
  review: r,
  update,
  notify,
  ask,
  trace,
  selected,
}: Props & {
  notify: (message: string) => void;
  ask: (title: string, description: string, action: string) => Promise<boolean>;
  trace: (d: Decision, button: HTMLButtonElement) => void;
  selected?: Decision;
}) {
  const [edit, setEdit] = useState("");
  const [text, setText] = useState("");
  const pending = r.rows.some(d => !d.suggested && actionable(r,d) && !r.approved.includes(d.id));
  const groups = [
    {title: "Gemini suggestions", rows: r.rows.filter(d => d.suggested && !r.approved.includes(d.id))},
    {title: "Confirmed", rows: r.rows.filter(d => d.status === "Confirmed" && (!d.suggested || r.approved.includes(d.id)))},
    {title: "Needs answer", rows: r.rows.filter(d => d.status === "Missing" || d.status === "Unclear")},
    {title: "Excluded", rows: r.exclusions},
  ];
  return (
    <div id="findings">
      <div className="summary">
        <ListChecks /> {tasks(r).length} included <span>·</span> {questionCount(r)}
      </div>
      <div className="bulk actions">
        <button className="primary" disabled={!pending} onClick={async () => {
          const next = addConfirmed(r);
          if (await update(next)) notify("Added " + next.bulkAdded?.length + " to the checklist.");
        }}>Add all confirmed</button>
        {!!r.bulkAdded?.length && <button onClick={async () => {
          if (await update(undoConfirmed(r))) notify("Undid the last group of additions.");
        }}><Undo2 /> Undo</button>}
      </div>
      {groups.map(({title, rows}) => rows.length > 0 && (
        <div key={title} className="resultGroup">
          <h2>{title}</h2>
          {rows.map((d) => {
            const status = d.status;
            const dates = status === "Unclear" ? clashes(r, dateGroup(d)) : [];
            if (dates.length > 1) {
              if (dates[0] !== d) return null;
              return (
                <article key={d.id} className="dateChoices">
                  <div><b className="unclear">Clashing dates</b><small>{d.category}</small></div>
                  <div>
                    <p>{dateQuestion(dates)}</p>
                    <div className="actions">
                      {dates.map(row => {
                        const value = dateValues(row.quote)[0];
                        return <button key={row.id} disabled={!value || row.duplicate} onClick={async () => {
                          if (await ask("Choose this date?", "Use " + value + " in the brief instead of the other proposed dates?", "Choose date"))
                            await update(chooseDeadline(r, row));
                        }}>Use {value}</button>;
                      })}
                    </div>
                    {[...dates, ...rows.filter(row => row.key === "date" && !dates.includes(row) && dateGroup(d) === "deadline")].map(row =>
                      <button className="quote" key={row.id} onClick={e => trace(row,e.currentTarget)}>
                        “{row.quote}” <Link2 />{row.corroborated && <small>Gemini match</small>}
                      </button>)}
                  </div>
                </article>
              );
            }
            const included = r.approved.includes(d.id),
              rejected = r.rejected.includes(d.id);
            const task = d.key === "task" && status === "Confirmed";
            return (
              <article
                key={d.id}
                className={selected?.id === d.id ? "traced" : ""}
              >
                <div>
                  <b className={status.toLowerCase()}>{d.suggested && !included ? "Check quote" : status}</b>
                  <small>{d.category}</small>
                  {d.suggested && <small>{included ? "Approved Gemini suggestion" : "Gemini · Add individually if agreed"}</small>}
                  {d.corroborated && <small>Gemini match</small>}
                </div>
                <div>
                  {d.message !== d.quote && <p>{d.message}</p>}
                  {d.quote &&
                    (d.duplicate ? (
                      <p>
                        “{d.quote}” · Repeated text. Clarify the request before
                        using this quote.
                      </p>
                    ) : (
                      <button
                        className="quote"
                        onClick={(e) => trace(d, e.currentTarget)}
                      >
                        “{d.quote}” <Link2 />
                      </button>
                    ))}
                  {task &&
                    (edit === d.id ? (
                      <div className="amend">
                        <label>
                          Task wording
                          <input
                            autoFocus
                            maxLength={500}
                            value={text}
                            onChange={(e) => setText(e.target.value)}
                          />
                        </label>
                        <small>
                          Changes need fresh approval. The source quote stays
                          unchanged.
                        </small>
                        {mentionsExcluded(r, text) && (
                          <small role="alert">This wording overlaps excluded work. Check the client’s wording.</small>
                        )}
                        <div className="actions">
                          <button
                            disabled={!text.trim() || mentionsExcluded(r, text)}
                            onClick={async () => {
                              if (await update(change(r, d, "amend", text)))
                                setEdit("");
                            }}
                          >
                            Save edit
                          </button>
                          <button onClick={() => setEdit("")}>Cancel</button>
                        </div>
                      </div>
                    ) : (
                      <>
                        {r.amendments[d.id] && (
                          <p className="manual">{label(r, d)}</p>
                        )}
                        <div className="actions">
                          {rejected ? (
                            <button
                              onClick={() => update(change(r, d, "restore"))}
                            >
                              <Undo2 /> Restore rejected task
                            </button>
                          ) : (
                            <>
                              <button
                                className="approve"
                                aria-pressed={included}
                                onClick={async () => {
                                  if (await update(
                                    change(
                                      r,
                                      d,
                                      included ? "remove" : "approve",
                                    ),
                                  ) && !included) notify("Added to checklist.");
                                }}
                              >
                                {included ? (
                                  <>
                                    <Check /> Included · Remove
                                  </>
                                ) : (
                                  "Add to checklist"
                                )}
                              </button>
                              <button
                                onClick={() => {
                                  setText(r.amendments[d.id] ?? d.quote);
                                  setEdit(d.id);
                                }}
                              >
                                <Pencil /> Edit
                              </button>
                              <button
                                onClick={() => update(change(r, d, "reject"))}
                              >
                                <X /> Reject
                              </button>
                            </>
                          )}
                        </div>
                      </>
                    ))}
                </div>
              </article>
            );
          })}
        </div>
      ))}
    </div>
  );
}
export function OutputTools({
  review: r,
  tab,
  update,
  draft,
  value,
  setText,
}: Props & {
  tab: number;
  draft: RefObject<HTMLTextAreaElement | null>;
  value: string;
  setText: (s: string) => void;
}) {
  const work = tasks(r),
    total = questions(r).length;
  function move(delta: number) {
    const node = draft.current;
    if (!node) return;
    const lines = value.split("\n");
    const i = value.slice(0, node.selectionStart).split("\n").length - 1;
    const j = i + delta;
    if (j < 0 || j >= lines.length) return;
    [lines[i], lines[j]] = [lines[j], lines[i]];
    const ordered = lines.map((line, n) =>
      line.replace(/^\d+\. /, n + 1 + ". "),
    );
    setText(ordered.join("\n"));
    queueMicrotask(() => {
      node.focus();
      const pos = ordered.slice(0, j).reduce((sum, s) => sum + s.length + 1, 0);
      node.setSelectionRange(pos, pos);
    });
  }
  return (
    <div className="outputBar">
      {tab === 1 ? (
        work.length ? (
          <>
            <strong>Delivery checklist</strong>
            <small>
              {" "}
              {work.filter((d) => r.completed.includes(d.id)).length} of{" "}
              {work.length} complete
            </small>
            {work.map((d) => (
              <label key={d.id}>
                <input
                  type="checkbox"
                  checked={r.completed.includes(d.id)}
                  onChange={() => update(change(r, d, "complete"))}
                />
                {label(r, d)}
              </label>
            ))}
          </>
        ) : (
          <p className="empty"><ListChecks /> Add confirmed tasks in Review to build your checklist.</p>
        )
      ) : (
        <>
          <div className="line">
            <strong>Client questions · {questionCount(r)}</strong>
            {total > 5 && (
              <button onClick={() => update({ ...r, expanded: !r.expanded })}>
                {r.expanded ? "Show first 5" : "Show all " + total}
              </button>
            )}
          </div>
          {value ? (
            <div className="actions">
              <small>Place the cursor on a question to move it.</small>
              <button aria-label="Move question up" onClick={() => move(-1)}>
                <ArrowUp />
              </button>
              <button aria-label="Move question down" onClick={() => move(1)}>
                <ArrowDown />
              </button>
            </div>
          ) : (
            <p className="empty"><Check /> All clear. Add a question below if you need one.</p>
          )}
        </>
      )}
      {r.edits[tab] !== undefined && (
        <small className="manual">
          Manually edited · Check your changes before copying.
        </small>
      )}
    </div>
  );
}
