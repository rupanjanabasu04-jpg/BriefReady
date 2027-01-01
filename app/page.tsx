"use client";
import { useState, useEffect, useMemo, useRef } from "react";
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
  ArrowLeft,
  SlidersHorizontal,
  LockKeyhole,
  MessageSquareText,
  ScanText,
  Quote,
  ArrowUpRight,
  Layers,
  Check,
  CircleDashed,
  CircleAlert,
  Plus,
} from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  propose,
  acceptPatch,
  undoReply,
  type ReplyUndo,
  type Patch,
} from "./patches";
import { analyze } from "../dist/review";
import { BriefAutosave, DraftStatus } from "./Autosave";
import MyBriefs from "./MyBriefs";
import type { Brief, Snapshot } from "./briefs";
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
import {
  addExcerpt,
  createReview,
  output,
  evidenceFor,
  reconcile,
  type Decision,
} from "./decisions";
import { Findings, OutputTools } from "./ReviewTools";
export default function Workspace() {
  const [toggle, setToggle] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const request = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState("");
  const [review, setReview] = useState<Review>();
  const [editing, setEditing] = useState(true);
  const [busy, setBusy] = useState(false);
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/capabilities", { signal: controller.signal, cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!controller.signal.aborted) setAvailable(data?.gemini === true);
      })
      .catch(() => {
        /* Local review remains available offline. */
      });
    return () => controller.abort();
  }, []);
  const [ai, setAI] = useState(false);
  const [save, setSave] = useState<boolean | Snapshot>(false);
  const [notice, setNotice] = useState("");
  const [tab, setTab] = useState(0);
  const [reply, setReply] = useState("");
  const [changes, setChanges] = useState<Patch[]>([]);
  const [previous, setPrevious] = useState<ReplyUndo>();
  const [selected, setSelected] = useState<Decision>();
  const origin = useRef<HTMLButtonElement | null>(null);
  const draft = useRef<HTMLTextAreaElement>(null);
  const source = useRef<HTMLDivElement>(null);
  const started = useRef(false);
  const snapshot = useMemo(() => ({ text, review, reply }), [text, review, reply]);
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
    if (window.innerWidth <= 800) setToggle(false);
    requestAnimationFrame(() => request.current?.focus());
  }
  useEffect(() => {
    let active = true;
    readDraft()
      .then((saved) => {
        if (!saved || !active || started.current) return;
        setText(saved.text);
        setSave(saved);
        setReply(saved.reply);
        setReview(saved.review);
        setEditing(!saved.review || saved.review.text !== saved.text);
      })
      .catch(() =>
        setNotice("Storage unavailable. You can still review and copy."),
      );
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(""), 4000);
    return () => clearTimeout(id);
  }, [notice]);
  async function submit() {
    if (!text.trim() || text.length > 10000 || busy) return;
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
        if (!response.ok) {
          setNotice(response.status === 429
            ? "Review limit reached. Using local rules."
            : response.status === 504
              ? "Gemini timed out. Using local rules."
              : "AI review unavailable. Using local rules.");
          throw Error();
        }
        const data = await response.json();
        if (data.mode !== "gemini" || !Array.isArray(data.rows) || !data.rows.some((r: {corroborated?: boolean}) => r.corroborated === true))
          throw Error("Invalid review");
        createReview({
          text,
          rows: data.rows,
          mode,
          approved: [],
          replies: [],
          edits: {},
        });
        rows = data.rows;
        if (controller.signal.aborted) return;
        mode = "Local review · Gemini matches marked";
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

    setReview(
      createReview({ text, rows, mode, approved: [], replies: [], edits: {} }),
    );
    navigateTo(1);
    setChanges([]);
    setReply("");
    setSelected(undefined);
    setPrevious(undefined);
  }
  function update(next: Review) {
    if (!review) return false;
    const result = reconcile(review, next, (field, removed, added) =>
      confirm(
        `Your ${field} has custom wording. Keep those edits and apply only matching changes? Review your wording afterwards. Cancel leaves everything unchanged.\n\nOriginal lines affected\n${removed.join("\n")}\n\nNew lines\n${added.join("\n") || "(none)"}`,
      ),
    );
    if (result === review) return false;
    setChanges([]);
    setReview({ ...result, revision: (review.revision ?? 0) + 1 });
    return true;
  }
  function editOutput(value: string) {
    if (!review) return;
    setChanges([]);

    setReview({
      ...review,
      revision: (review.revision ?? 0) + 1,
      edits: { ...review.edits, [tab]: value },
    });
  }
  const [current, setCurrent] = useState<Brief>();
  const [detached, setDetached] = useState(false);
  function openBrief(item: Brief) {
    started.current = true;
    setCurrent(item);
    setDetached(true);
    setSave(false);
    setText(item.text);
    setReview(item.review);
    setEditing(!item.review || item.text !== item.review.text);
    setReply(item.reply);
    setTab(0);
    setChanges([]);
    setSelected(undefined);
    setPrevious(undefined);
    setAI(false);
    setToggle(false);
    setNotice("Opened “" + item.name + "”");
    window.scrollTo(0, 0);
  }
  function reset() {
    if ((review || text) && !confirm(detached ? "Clear the editor? Saved briefs and your remembered draft will stay." : "Clear this editor and its remembered draft? Named briefs will stay."))
      return;
    started.current = true;
    pending.current?.abort();
    setCurrent(undefined);
    setSave(false);
    setReview(undefined);
    setChanges([]);
    setPrevious(undefined);
    setReply("");
    setSelected(undefined);
    setText("");
    setEditing(true);
    setAI(false);
    if (!detached) writeDraft().catch(() => setNotice("Could not clear browser storage."));
  }
  const evidence =
    review && selected ? evidenceFor(review, selected) : undefined;
  const start =
    selected && evidence?.slice(selected.start, selected.end) === selected.quote
      ? selected.start
      : -1;
  const step = editing || !review ? 0 : tab + 1;
  const canResume = review?.text === text;
  function navigateTo(index: number) {
    setEditing(index === 0);
    if (index) setTab(index - 1);
    setToggle(false);
    requestAnimationFrame(() => {
      const current = document.querySelector<HTMLElement>('.steps [aria-current="step"]');
      current?.focus({ preventScroll: true });
      current?.closest(".journey")?.scrollIntoView({ block: "start" });
    });
  }
  const progress = (
    <div className="journey">
      <div className="steps" role="group" aria-label="Brief progress">
        {["Request", ...tabs].map((name, index) => (
          <button
            type="button"
            key={name}
            aria-current={step === index ? "step" : undefined}
            className={index < step ? "past" : ""}
            disabled={busy || (index > 0 && !canResume)}
            onClick={() => navigateTo(index)}
          >
            <span aria-hidden="true">{index + 1}</span>
            {name}
          </button>
        ))}
      </div>
      {step > 0 && (
        <div className="stepActions">
          <button onClick={() => navigateTo(step - 1)}>
            <ArrowLeft /> Back
          </button>
          {step < tabs.length && (
            <button className="primary" onClick={() => navigateTo(step + 1)}>
              Next <ArrowRight />
            </button>
          )}
        </div>
      )}
    </div>
  );
  const value = review && tab ? output(review, tab) : "";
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
              disabled={!review || busy || !canResume}
              className={!editing && tab === i ? "chosen" : ""}
              onClick={() => {
                navigateTo(i + 1);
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
          <a className="repo" href="https://github.com/rupanjanabasu04-jpg/BriefReady" target="_blank" rel="noopener noreferrer">View on GitHub <ArrowUpRight /></a>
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
            <span className="mobileBrand">BriefReady</span><span className="crumb">Workspace</span>
            <ChevronRight className="crumb" size={14} />
            <span className="location">{editing ? "New brief" : "Project review"}</span>
            <nav>
              <MyBriefs
                snapshot={snapshot}
                current={current}
                onCurrent={setCurrent}
                onOpen={openBrief}
                busy={busy}
              />
              <Dialog.Root>
                <Dialog.Trigger aria-label="How it works">
                  <CircleHelp />
                  <span>How it works</span>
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
                <div className="sheet">
                  <div className="intro">
                    <h1>New <em>brief</em></h1>
                    <p>
                      Turn a client message into a clear project brief.
                    </p>
                  </div>
                  {progress}
                  <form
                    autoComplete="off"
                    onSubmit={(event) => {
                      event.preventDefault();
                      if (canResume) navigateTo(1);
                      else void submit();
                    }}
                  >
                    <div className="line">
                      <label htmlFor="request">
                        <MessageSquareText />
                        Client request
                      </label>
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
                      autoComplete="off"
                      id="request"
                      ref={request}
                      onKeyDown={(e) => {
                        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                          e.preventDefault();
                          if (canResume) navigateTo(1);
                          else void submit();
                        }
                      }}
                      disabled={busy}
                      aria-invalid={text.length > 10000}
                      required
                      value={text}
                      onChange={(e) => {
                        started.current = true;
                        setText(e.target.value);
                      }}
                      placeholder="Paste a client email or message here…"
                    />
                    {text.length > 10000 && (
                      <p className="validation" role="alert">
                        Shorten your request by {text.length - 10000} character
                        {text.length === 10001 ? "" : "s"}.
                      </p>
                    )}
                    <div className="line controls">
                      {available ? (
                        <label className="mode">
                          <input
                            type="checkbox"
                            disabled={busy}
                            checked={ai}
                            onChange={(e) => setAI(e.target.checked)}
                          />
                          <SlidersHorizontal />
                          Use Gemini
                        </label>
                      ) : (
                        <span className="mode"><LockKeyhole /> Local review</span>
                      )}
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
                        disabled={busy || !text.trim() || text.length > 10000}
                      >
                        {busy ? "Checking…" : canResume ? "Next" : (
                          <><span aria-hidden="true">Next · </span>Review request</>
                        )}
                        <ArrowRight />
                      </button>
                    </div>
                    {canResume && (
                      <button type="button" disabled={busy} onClick={() => void submit()}>
                        Review request again
                      </button>
                    )}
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
                      <ScanText />
                      Example review
                    </h2>
                    <div className="examplegrid">
                      <blockquote>
                        <Quote aria-hidden="true" />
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
                            <mark tabIndex={-1}>{selected.quote}</mark>
                            {evidence.slice(start + selected.quote.length)}
                          </>
                        ) : (
                          review.text
                        )}
                      </div>
                      <small>{review.mode}</small>
                      {!selected && (
                        <button
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            const selection = window.getSelection();
                            const node = document.getElementById("source");
                            if (
                              !selection?.rangeCount ||
                              !node ||
                              !node.contains(selection.anchorNode) ||
                              !node.contains(selection.focusNode) ||
                              selection.isCollapsed
                            )
                              return setNotice(
                                "Select a unique phrase in the client request first.",
                              );
                            const range = selection.getRangeAt(0);
                            const before = range.cloneRange();
                            before.selectNodeContents(node);
                            before.setEnd(
                              range.startContainer,
                              range.startOffset,
                            );
                            const offset = before.toString().length;
                            const next = addExcerpt(
                              review,
                              offset,
                              offset + range.toString().length,
                            );
                            if (next === review)
                              return setNotice(
                                "Select a short, unique phrase outside existing or uncertain scope.",
                              );
                            if (update(next)) {
                              setTab(0);
                              setNotice("Selection added for review.");
                            }
                          }}
                        >
                          Propose selected text
                        </button>
                      )}
                      {!!review.replies.length && (
                        <details>
                          <summary>Reply history</summary>
                          {review.replies.map((message, i) => (
                            <p key={i}>{message}</p>
                          ))}
                        </details>
                      )}
                      {selected && (
                        <button
                          className="back"
                          onClick={() => {
                            setSelected(undefined);
                            origin.current?.focus();
                            origin.current?.scrollIntoView({ block: "center" });
                          }}
                        >
                          ← Back to finding
                        </button>
                      )}
                    </div>
                    <div className="paper">
                      <label htmlFor="reply">Client reply</label>
                      <textarea
                        autoComplete="off"
                        id="reply"
                        value={reply}
                        aria-invalid={reply.length > 10000}
                        onChange={(e) => {
                          setReply(e.target.value);
                          setChanges([]);
                        }}
                        placeholder="Paste a clarification…"
                      />
                      {reply.length > 10000 && (
                        <p className="validation" role="alert">
                          Replies are limited to 10,000 characters.
                        </p>
                      )}
                      <button
                        disabled={!reply.trim() || reply.length > 10000}
                        onClick={() => {
                          const proposals = propose(review, reply);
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
                          {[...review.rows, ...review.exclusions]
                            .filter((old) => row.targets.includes(old.id))
                            .map((old) => old.quote || old.message)
                            .join(" / ")}{" "}
                          → <strong>{row.quote}</strong>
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
                                const next = acceptPatch(review, row, reply);
                                if (next !== review && update(next)) {
                                  setPrevious({
                                    before: review,
                                    targets: row.targets,
                                  });
                                  setSelected(undefined);
                                  setChanges(
                                    propose(
                                      {
                                        ...next,
                                        revision: (review.revision ?? 0) + 1,
                                      },
                                      reply,
                                    ).filter((p) =>
                                      changes.some(
                                        (c) => c !== row && c.key === p.key,
                                      ),
                                    ),
                                  );
                                }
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
                            if (!update(undoReply(review, previous))) return;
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
                    {progress}
                    {tab === 0 ? (
                      <Findings
                        review={review}
                        update={update}
                        selected={selected}
                        trace={(d, button) => {
                          origin.current = button;
                          setSelected(d);
                          requestAnimationFrame(() => {
                            const mark = source.current?.querySelector("mark");
                            mark?.focus({ preventScroll: true });
                            mark?.scrollIntoView({ block: "center" });
                          });
                        }}
                      />
                    ) : (
                      <div id="output">
                        <OutputTools
                          review={review}
                          tab={tab}
                          update={update}
                          draft={draft}
                          value={value}
                          setText={editOutput}
                        />
                        <textarea
                          ref={draft}
                          autoComplete="off"
                          id="draft"
                          aria-label="Editable output"
                          value={value}
                          onChange={(e) => editOutput(e.target.value)}
                        />
                        <div className="line">
                          <button
                            onClick={() => {
                              if (confirm("Restore generated text?")) {
                                const edits = { ...review.edits };
                                delete edits[tab];
                                setChanges([]);
                                setReview({
                                  ...review,
                                  revision: (review.revision ?? 0) + 1,
                                  edits,
                                });
                              }
                            }}
                          >
                            Restore suggested text
                          </button>
                          <button
                            disabled={!value.trim()}
                            onClick={() => {
                              const link = document.createElement("a");
                              link.href = URL.createObjectURL(
                                new Blob([value], {
                                  type: "text/plain;charset=utf-8",
                                }),
                              );
                              link.download =
                                "BriefReady-" + tabs[tab] + ".txt";
                              link.click();
                              setTimeout(
                                () => URL.revokeObjectURL(link.href),
                                1000,
                              );
                            }}
                          >
                            Save .txt
                          </button>
                          <button
                            disabled={!value.trim()}
                            onClick={() => window.print()}
                          >
                            Print / Save PDF
                          </button>
                          <button
                            disabled={!value.trim()}
                            className="primary"
                            onClick={async () => {
                              try {
                                await navigator.clipboard.writeText(value);
                                setNotice("Copied");
                              } catch {
                                draft.current?.focus();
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
              {current && (
                <BriefAutosave
                  key={current.key}
                  snapshot={snapshot}
                  current={current}
                  onSaved={setCurrent}
                />
              )}
              {(save || review || text.trim()) && (
                <div className="saveControl">
                  <label>
                    <input
                      type="checkbox"
                      checked={!!save}
                      onChange={(e) => {
                        if (detached && e.target.checked) {
                          if (!confirm("Replace any previously remembered draft with the current editor contents?")) return;
                          setDetached(false);
                        }
                        started.current = true;
                        setSave(e.target.checked);
                        if (!e.target.checked)
                          writeDraft().catch(() =>
                            setNotice("Storage unavailable"),
                          );
                      }}
                    />{" "}
                    Remember draft
                  </label>
                  {save && (
                    <DraftStatus
                      snapshot={snapshot}
                      restored={typeof save === "object" ? save : undefined}
                      notify={setNotice}
                    />
                  )}
                </div>
              )}
            </footer>
          </main>
        </div>
      </div>
      {!editing && value.trim() && (
        <section className="printDocument">
          <div>BriefReady · {tab === 1 ? "Project brief" : "Client questions"}</div>
          <pre>{value}</pre>
        </section>
      )}
      <div id="notice" role="status">
        {notice}
      </div>
    </>
  );
}
