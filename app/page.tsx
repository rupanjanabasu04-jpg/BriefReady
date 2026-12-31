"use client";
import { useState, useEffect, useRef } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  analyze,
  outputs,
  replyChanges,
  mergeDraftEdits,
  type Finding,
} from "../dist/review";
import { readDraft, writeDraft, type Review } from "./drafts";

const example =
  "Build a modern website quickly. We need a contact form but no online payments. Launch by 10 March. Actually, we need it by 1 March.";
const tabs = ["Review", "Brief", "Questions"];
function derive(review: Review) {
  return review.rows.filter(
    (row) =>
      row.key !== "task" ||
      row.status !== "Confirmed" ||
      review.approved.includes(row.quote),
  );
}
export default function Workspace() {
  const [text, setText] = useState("");
  const [review, setReview] = useState<Review>();
  const [editing, setEditing] = useState(true);
  const [busy, setBusy] = useState(false);
  const [ai, setAI] = useState(false);
  const [save, setSave] = useState(false);
  const [notice, setNotice] = useState("");
  const [tab, setTab] = useState(0);
  const [reply, setReply] = useState("");
  const [changes, setChanges] = useState<Finding[]>([]);
  const [previous, setPrevious] = useState<Review>();
  const [selected, setSelected] = useState<Finding>();
  const draft = useRef<HTMLTextAreaElement>(null);
  const source = useRef<HTMLDivElement>(null);
  const started = useRef(false);
  useEffect(() => {
    let active = true;
    readDraft()
      .then((saved) => {
        if (!saved || !active || started.current) return;
        setText(saved.text);
        setSave(true);
        if (saved.rows) {
          setReview(saved);
          setEditing(false);
        }
      })
      .catch(() =>
        setNotice("Storage unavailable. You can still review and copy."),
      );
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (save && review)
      writeDraft(review).catch(() =>
        setNotice("Could not save this draft. Copy your work before leaving."),
      );
  }, [review, save]);
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(""), 4000);
    return () => clearTimeout(id);
  }, [notice]);
  async function submit() {
    if (!text.trim() || busy) return;
    if (review && !confirm("Replace this review and its edits?")) return;
    started.current = true;
    let rows = analyze(text);
    let mode = "Local review";
    if (ai) {
      setBusy(true);
      try {
        const response = await fetch("/api/review", {
          method: "POST",
          body: JSON.stringify({ text }),
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(20000),
        });
        if (!response.ok) throw Error();
        rows = (await response.json()).rows;
        mode = "Gemini review";
      } catch {
        mode = "Gemini unavailable · Local review";
        if (review && review.text === text) {
          setEditing(false);
          setNotice("Retry failed. Your previous review is available.");
          return;
        }
      } finally {
        setBusy(false);
      }
    }
    setReview({ text, rows, mode, approved: [], replies: [], edits: {} });
    setTab(0);
    setEditing(false);
    setChanges([]);
    setReply("");
    setSelected(undefined);
    setPrevious(undefined);
  }
  function update(next: Review) {
    if (!review) return;
    next.edits = mergeDraftEdits(review.edits, derive(review), derive(next));
    setReview(next);
  }
  function reset() {
    if (!confirm("Clear this brief and its saved copy?")) return;
    started.current = true;
    setSave(false);
    setReview(undefined);
    setText("");
    setEditing(true);
    setAI(false);
    writeDraft().catch(() => setNotice("Could not clear browser storage."));
  }
  const evidence = selected?.reply
    ? review?.replies.find((value) => value.includes(selected.quote))
    : review?.text;
  const start = selected && evidence ? evidence.indexOf(selected.quote) : -1;
  const value =
    review && tab
      ? (review.edits[tab] ?? outputs(derive(review))[tab - 1])
      : "";
  return (
    <>
      <header>
        <button id="brand" disabled={busy} onClick={() => setEditing(true)}>
          <i />
          BriefReady
        </button>
        <nav>
          <Dialog.Root>
            <Dialog.Trigger>How it works</Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="overlay" />
              <Dialog.Content className="panel help">
                <Dialog.Title>Review a request</Dialog.Title>
                <Dialog.Description>
                  Paste a client message. Check each quote and approve the work
                  you agree to include. Edit the brief or copy open questions.
                  Local review uses language rules and can miss unusual wording.
                </Dialog.Description>
                <Dialog.Close className="primary">Got it</Dialog.Close>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
          <button id="reset" disabled={busy} onClick={reset}>
            ＋ New brief
          </button>
        </nav>
      </header>
      <main>
        {editing || !review ? (
          <section id="start">
            <div className="intro">
              <small>PROJECT BRIEF REVIEW</small>
              <h1>
                Get clear on
                <br />
                the <em>scope.</em>
              </h1>
              <p>
                Turn a client message into an editable brief, a deliverables
                checklist and questions to send back.
              </p>
            </div>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void submit();
              }}
            >
              <div className="line">
                <label htmlFor="request">Client request</label>
                <button
                  id="example"
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    started.current = true;
                    setText(example);
                    setAI(false);
                  }}
                >
                  Try an example ↗
                </button>
              </div>
              <textarea
                id="request"
                disabled={busy}
                maxLength={10000}
                required
                value={text}
                onChange={(e) => {
                  started.current = true;
                  setText(e.target.value);
                }}
                placeholder="Paste a client email or message here…"
              />
              <label className="mode">
                <input
                  type="checkbox"
                  disabled={busy}
                  checked={ai}
                  onChange={(e) => setAI(e.target.checked)}
                />{" "}
                Use Gemini review
              </label>
              {ai && (
                <p>
                  Gemini receives this request. Use sample or redacted text.
                </p>
              )}
              <div className="line">
                <span>{text.length} / 10,000</span>
                <button className="primary" disabled={busy || !text.trim()}>
                  {busy ? "Checking request…" : "Review request →"}
                </button>
              </div>
              {review && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setText(review.text);
                    setEditing(false);
                  }}
                >
                  Return to brief
                </button>
              )}
            </form>
            <aside>
              <span className="pin" />
              <small>EXAMPLE REVIEW</small>
              <blockquote>
                “We need a <mark>modern</mark> website with a contact form by
                Friday.”
              </blockquote>
              <div className="annotation">What does modern mean?</div>
              <article>
                <b className="confirmed">✓　Confirmed</b>Website with a contact
                form
              </article>
              <article>
                <b className="unclear">?　Unclear</b>“Modern” needs a style
                reference.
              </article>
              <article>
                <b className="missing">○　Missing</b>Who will supply the
                content?
              </article>
            </aside>
          </section>
        ) : (
          <section id="work">
            <div className="line">
              <h2>Project review</h2>
              <button onClick={() => setEditing(true)}>Edit request</button>
            </div>
            <div className="columns">
              <section>
                <div className="paper" ref={source}>
                  <small>CLIENT REQUEST</small>
                  <div id="source">
                    {selected?.reply && review.text}
                    {selected?.reply && <b>Client reply</b>}
                    {selected && evidence && start >= 0 ? (
                      <>
                        {evidence.slice(0, start)}
                        <mark>{selected.quote}</mark>
                        {evidence.slice(start + selected.quote.length)}
                      </>
                    ) : (
                      review.text
                    )}
                  </div>
                  <small>{review.mode}</small>
                </div>
                <div className="paper">
                  <label htmlFor="reply">Client reply</label>
                  <textarea
                    id="reply"
                    value={reply}
                    maxLength={10000}
                    onChange={(e) => {
                      setReply(e.target.value);
                      setChanges([]);
                    }}
                    placeholder="Paste a clarification…"
                  />
                  <button
                    onClick={() => {
                      const proposals = replyChanges(review.rows, reply);
                      setChanges(proposals);
                      if (!proposals.length)
                        setNotice(
                          "No matching decision. Try a specific date or page count.",
                        );
                    }}
                  >
                    Preview changes →
                  </button>
                  {changes.map((row) => (
                    <article key={row.key}>
                      {review.rows
                        .filter((old) => old.key === row.key)
                        .map((old) => old.quote || "Pending")
                        .join(" / ")}{" "}
                      → {row.quote}
                      <div className="line">
                        <button
                          onClick={() => {
                            setPrevious(review);
                            update({
                              ...review,
                              rows: [
                                ...review.rows.filter(
                                  (old) =>
                                    old.key !== row.key ||
                                    old.status === "Excluded",
                                ),
                                { ...row, reply: true },
                              ],
                              replies: [...review.replies, reply],
                            });
                            setChanges(
                              changes.filter((other) => other !== row),
                            );
                          }}
                        >
                          Approve
                        </button>
                        <button
                          onClick={() =>
                            setChanges(changes.filter((other) => other !== row))
                          }
                        >
                          Keep pending
                        </button>
                      </div>
                    </article>
                  ))}
                  {previous && (
                    <button
                      onClick={() => {
                        update({ ...previous, approved: review.approved });
                        setPrevious(undefined);
                        setSelected(undefined);
                        setChanges([]);
                      }}
                    >
                      Undo last approval
                    </button>
                  )}
                </div>
              </section>
              <section>
                <div className="tabs">
                  {tabs.map((name, i) => (
                    <button
                      key={name}
                      className={tab === i ? "active" : ""}
                      aria-pressed={tab === i}
                      onClick={() => setTab(i)}
                    >
                      {name}
                    </button>
                  ))}
                </div>
                {tab === 0 ? (
                  <div id="findings">
                    {["Confirmed", "Unclear", "Missing", "Excluded"].map(
                      (status) =>
                        review.rows
                          .filter((row) => row.status === status)
                          .map((row, i) => {
                            const included = review.approved.includes(
                              row.quote,
                            );
                            return (
                              <article key={status + i}>
                                <b className={status.toLowerCase()}>{status}</b>
                                <div>
                                  {row.message !== row.quote && row.message}
                                  {row.quote && (
                                    <button
                                      onClick={() => {
                                        setSelected(row);
                                        source.current?.scrollIntoView({
                                          block: "center",
                                        });
                                      }}
                                    >
                                      “{row.quote}” ↗
                                    </button>
                                  )}
                                  {row.key === "task" &&
                                    status === "Confirmed" && (
                                      <button
                                        className="approve"
                                        aria-pressed={included}
                                        onClick={() =>
                                          update({
                                            ...review,
                                            approved: included
                                              ? review.approved.filter(
                                                  (q) => q !== row.quote,
                                                )
                                              : [...review.approved, row.quote],
                                          })
                                        }
                                      >
                                        {included
                                          ? "✓ Included · Remove"
                                          : "Add to checklist"}
                                      </button>
                                    )}
                                </div>
                              </article>
                            );
                          }),
                    )}
                  </div>
                ) : (
                  <div id="output">
                    {tab === 1 && !review.approved.length && (
                      <p>
                        Approve deliverables in Review to add them to the
                        checklist.
                      </p>
                    )}
                    <textarea
                      ref={draft}
                      id="draft"
                      aria-label="Editable output"
                      value={value}
                      onChange={(e) =>
                        setReview({
                          ...review,
                          edits: { ...review.edits, [tab]: e.target.value },
                        })
                      }
                    />
                    <div className="line">
                      <button
                        onClick={() => {
                          if (confirm("Restore generated text?")) {
                            const edits = { ...review.edits };
                            delete edits[tab];
                            setReview({ ...review, edits });
                          }
                        }}
                      >
                        Restore suggested text
                      </button>
                      <button
                        disabled={!value}
                        className="primary"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(value);
                            setNotice("Copied");
                          } catch {
                            draft.current?.select();
                            setNotice("Text selected. Use Copy.");
                          }
                        }}
                      >
                        Copy {tabs[tab].toLowerCase()}
                      </button>
                    </div>
                  </div>
                )}
              </section>
            </div>
          </section>
        )}
        <footer>
          <span>Local review runs in your browser.</span>
          {review && (
            <label>
              <input
                type="checkbox"
                checked={save}
                onChange={(e) => {
                  setSave(e.target.checked);
                  if (!e.target.checked)
                    writeDraft().catch(() => setNotice("Storage unavailable"));
                }}
              />{" "}
              Remember draft
            </label>
          )}
        </footer>
      </main>
      <div id="notice" role="status">
        {notice}
      </div>
    </>
  );
}
