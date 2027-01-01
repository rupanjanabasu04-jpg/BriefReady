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
  change,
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
  ask,
  trace,
  selected,
}: Props & {
  ask: (title: string, description: string, action: string) => Promise<boolean>;
  trace: (d: Decision, button: HTMLButtonElement) => void;
  selected?: Decision;
}) {
  const [edit, setEdit] = useState("");
  const [text, setText] = useState("");
  const rows = [...r.rows, ...r.exclusions];
  return (
    <div id="findings">
      <div className="summary">
        <ListChecks /> {tasks(r).length} included <span>·</span>{" "}
        {questions(r).length} open questions
      </div>
      {["Confirmed", "Unclear", "Missing", "Excluded"].map((status) =>
        rows
          .filter((d) => d.status === status)
          .map((d) => {
            const included = r.approved.includes(d.id),
              rejected = r.rejected.includes(d.id);
            const task = d.key === "task" && status === "Confirmed";
            return (
              <article
                key={d.id}
                className={selected?.id === d.id ? "traced" : ""}
              >
                <div>
                  <b className={status.toLowerCase()}>{status}</b>
                  <small>{d.category}</small>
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
                  {d.key === "date" &&
                    d.message.startsWith("Conflicting") &&
                    !d.duplicate &&
                    r.rows.filter(
                      (row) =>
                        row.key === "date" &&
                        row.message.startsWith("Conflicting"),
                    ).length > 1 && (
                      <button
                        onClick={async () => {
                          if (await ask("Choose this deadline?", "This replaces the other proposed dates with “" + d.quote + "”.", "Choose date"))
                            update(chooseDeadline(r, d));
                        }}
                      >
                        Use this deadline
                      </button>
                    )}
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
                                onClick={() =>
                                  update(
                                    change(
                                      r,
                                      d,
                                      included ? "remove" : "approve",
                                    ),
                                  )
                                }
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
          }),
      )}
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
          <p>Add agreed tasks in Review to build your checklist.</p>
        )
      ) : (
        <>
          <div className="line">
            <strong>Questions for the client</strong>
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
            <p>No open questions.</p>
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
