"use client";
import { useState, useEffect, useRef } from "react";
import Cover from "./Cover";
import {
  PanelLeft,
  SquarePen,
  FileText,
  CircleHelp,
  Globe,
  PenTool,
  Coffee,
  ChevronRight,
  ArrowRight,
  Sparkles,
  LockKeyhole,
  BookOpen,
  ArrowUpRight,
  Layers,
  Check,
  CircleDashed,
  CircleAlert,
  Plus,
} from "lucide-react";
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
const samples = [
  { name: "Website redesign", icon: Globe, text: example },
  {
    name: "Brand identity",
    icon: PenTool,
    text: "Design three logo concepts. Supply SVG files. No website. Deliver by 12 June.",
  },
  {
    name: "Café menu",
    icon: Coffee,
    text: "Build a bakery website. Add a menu page. I’ll send the photos. Maybe add online ordering later.",
  },
];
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
  const [toggle, setToggle] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const request = useRef<HTMLTextAreaElement>(null);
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
  function loadSample(sample: string) {
    if (
      text.trim() &&
      text !== sample &&
      !samples.some((s) => s.text === text) &&
      !confirm("Replace the text in the editor?")
    )
      return;
    started.current = true;
    setEditing(true);
    setText(sample);
    setAI(false);
    if (window.innerWidth <= 760) setToggle(false);
    requestAnimationFrame(() => request.current?.focus());
  }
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
      const controller = new AbortController();
      pending.current = controller;
      setBusy(true);
      try {
        const response = await fetch("/api/review", {
          method: "POST",
          body: JSON.stringify({ text }),
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(20000),
          ]),
        });
        if (!response.ok) throw Error();
        rows = (await response.json()).rows;
        if (controller.signal.aborted) return;
        mode = "Gemini review";
      } catch {
        if (controller.signal.aborted) return;
        mode = "Gemini unavailable · Local review";
        if (review && review.text === text) {
          setEditing(false);
          setNotice("Retry failed. Your previous review is available.");
          return;
        }
      } finally {
        pending.current = null;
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
    if ((review || text) && !confirm("Clear this brief and its saved copy?"))
      return;
    started.current = true;
    pending.current?.abort();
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
  const start =
    selected && !selected.duplicate && evidence
      ? (selected.start ?? evidence.indexOf(selected.quote))
      : -1;
  const value =
    review && tab
      ? (review.edits[tab] ?? outputs(derive(review))[tab - 1])
      : "";
  return (
    <>
      <div className={toggle ? "shell toggled" : "shell"}>
        <aside className="sidebar">
          <div className="brand">
            <span>
              <Layers size={21} />
            </span>
            BriefReady
          </div>
          <button
            className="new"
            onClick={() => {
              reset();
              setToggle(false);
            }}
          >
            <Plus />
            New brief
          </button>
          <small>Workspace</small>
          <button
            className={editing ? "chosen" : ""}
            disabled={busy}
            onClick={() => {
              setEditing(true);
              setToggle(false);
            }}
          >
            <SquarePen />
            Client request
          </button>
          {tabs.map((t, i) => (
            <button
              key={t}
              disabled={!review || busy}
              className={!editing && tab === i ? "chosen" : ""}
              onClick={() => {
                setEditing(false);
                setTab(i);
                setToggle(false);
              }}
            >
              {i === 0 ? <Layers /> : i === 1 ? <FileText /> : <CircleHelp />}
              {["Review scope", "Project brief", "Client questions"][i]}
            </button>
          ))}
          <small>Examples</small>
          {samples.map(({ icon: Icon, name, text }) => (
            <button key={name} onClick={() => loadSample(text)} disabled={busy}>
              <Icon />
              {name}
            </button>
          ))}
          <div className="spacer" />
          <div className="profile">
            <span>G</span>
            <div>
              Guest workspace<div>On this device</div>
            </div>
          </div>
        </aside>
        {toggle && (
          <button
            className="shade"
            aria-label="Close navigation"
            onClick={() => setToggle(false)}
          />
        )}
        <div className="canvas">
          <header>
            <button
              aria-label="Toggle navigation"
              onClick={() => setToggle(!toggle)}
            >
              <PanelLeft />
            </button>
            <span className="crumb">Workspace</span>
            <ChevronRight className="crumb" size={14} />
            {editing ? "New brief" : "Project review"}
            <nav>
              <Dialog.Root>
                <Dialog.Trigger>
                  <CircleHelp />
                  How it works
                </Dialog.Trigger>
                <Dialog.Portal>
                  <Dialog.Overlay className="overlay" />
                  <Dialog.Content className="panel help">
                    <Dialog.Title>Review a request</Dialog.Title>
                    <Dialog.Description>
                      Paste a client message. Check each quote and approve the
                      work you agree to include. Edit the brief or copy open
                      questions. Local review uses language rules and can miss
                      unusual wording.
                    </Dialog.Description>
                    <Dialog.Close className="primary">Got it</Dialog.Close>
                  </Dialog.Content>
                </Dialog.Portal>
              </Dialog.Root>
            </nav>
          </header>
          <main>
            {editing || !review ? (
              <section id="start">
                <Cover />
                <div className="sheet">
                  <div className="intro">
                    <div className="stamp">
                      <BookOpen size={34} />
                    </div>
                    <h1>New brief</h1>
                    <p>
                      Paste a client message to see what’s agreed, what’s
                      missing and what to ask next.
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
                          loadSample(example);
                        }}
                      >
                        Try an example <ArrowUpRight />
                      </button>
                    </div>
                    <textarea
                      id="request"
                      ref={request}
                      onKeyDown={(e) => {
                        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                          e.preventDefault();
                          void submit();
                        }
                      }}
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
                    <div className="line controls">
                      <label className="mode">
                        <input
                          type="checkbox"
                          disabled={busy}
                          checked={ai}
                          onChange={(e) => setAI(e.target.checked)}
                        />
                        <Sparkles />
                        Use Gemini
                      </label>
                      {busy && (
                        <button
                          type="button"
                          onClick={() => pending.current?.abort()}
                        >
                          Cancel
                        </button>
                      )}
                      <span>
                        {text.length.toLocaleString("en-US")} / 10,000
                      </span>
                      <button
                        className="primary"
                        disabled={busy || !text.trim()}
                      >
                        {busy ? "Checking…" : "Review request"}
                        <ArrowRight />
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
                  <div className="privacy">
                    <LockKeyhole />
                    {ai
                      ? "Google Gemini will receive your message. Remove private details first."
                      : "Local review stays in your browser."}
                  </div>
                  <section className="sample">
                    <h2
                      style={{
                        fontSize: 15,
                        fontWeight: 600,
                        letterSpacing: 0,
                      }}
                    >
                      Example review
                    </h2>
                    <div className="examplegrid">
                      <blockquote>
                        “Build a <mark>modern</mark> website quickly. We need a
                        contact form but no online payments.”
                      </blockquote>
                      <div>
                        <p>
                          <b className="confirmed">
                            <Check />
                            Confirmed
                          </b>
                          Website and contact form
                        </p>
                        <p>
                          <b className="unclear">
                            <CircleAlert />
                            Unclear
                          </b>
                          What does “modern” mean?
                        </p>
                        <p>
                          <b className="missing">
                            <CircleDashed />
                            Missing
                          </b>
                          Who will write the copy?
                        </p>
                      </div>
                    </div>
                  </section>
                </div>
              </section>
            ) : (
              <section id="work">
                <div className="line">
                  <h1 style={{ fontSize: 32 }}>Project review</h1>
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
                            .filter((old) =>
                              row.target
                                ? old.quote === row.target
                                : old.key === row.key,
                            )
                            .map((old) => old.quote || "Pending")
                            .join(" / ")}{" "}
                          → {row.quote}
                          {row.target && (
                            <p>
                              {row.status === "Excluded"
                                ? row.message
                                : "Include online ordering in scope"}
                            </p>
                          )}
                          <div className="line">
                            <button
                              onClick={() => {
                                setPrevious(review);
                                update({
                                  ...review,
                                  rows: [
                                    ...review.rows.filter(
                                      (old) =>
                                        (row.target
                                          ? old.quote !== row.target
                                          : old.key !== row.key) ||
                                        old.status === "Excluded",
                                    ),
                                    { ...row, reply: true },
                                  ],
                                  replies: [...review.replies, reply],
                                  approved:
                                    row.target && row.key === "task"
                                      ? [...review.approved, row.quote]
                                      : review.approved,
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
                                setChanges(
                                  changes.filter((other) => other !== row),
                                )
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
                            update({
                              ...previous,
                              approved: review.approved.filter((q) =>
                                previous.rows.some(
                                  (r) => r.quote === q && r.key === "task",
                                ),
                              ),
                            });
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
                                    <b className={status.toLowerCase()}>
                                      {status}
                                    </b>
                                    <div>
                                      {row.message !== row.quote && row.message}
                                      {row.quote && (
                                        <button
                                          onClick={() => {
                                            if (row.duplicate) {
                                              setNotice(
                                                "Repeated quote. Edit the request to clarify the wording.",
                                              );
                                              return;
                                            }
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
                                                  : [
                                                      ...review.approved,
                                                      row.quote,
                                                    ],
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
              {review && (
                <label>
                  <input
                    type="checkbox"
                    checked={save}
                    onChange={(e) => {
                      setSave(e.target.checked);
                      if (!e.target.checked)
                        writeDraft().catch(() =>
                          setNotice("Storage unavailable"),
                        );
                    }}
                  />{" "}
                  Remember draft
                </label>
              )}
            </footer>
          </main>
        </div>
      </div>
      <div id="notice" role="status">
        {notice}
      </div>
    </>
  );
}
