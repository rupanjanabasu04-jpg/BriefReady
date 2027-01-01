"use client";
import { flushSync } from "react-dom";
import { useState, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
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
  CalendarDays, Copy, ChevronDown,
  ArrowUpRight,
  Layers,
  Check,

  Plus,
} from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  propose,
  acceptPatch, deferPatch,
  undoReply,
  type ReplyUndo,
} from "./patches";
import { analyze, requestError } from "../dist/review";
import { BriefAutosave, DraftStatus } from "./Autosave";
import { DocumentView, RequestDrawing } from "./Document";
import ShareExport from "./ShareExport";
import { useConfirmation } from "./Confirmation";
import MyBriefs from "./MyBriefs";
import type { Brief, Snapshot } from "./briefs";
import { readDraft, writeDraft, type Review } from "./drafts";

const example =
  "Build a modern website quickly. We need a contact form but no online payments. Launch by 10 March. Actually, we need it by 1 March.";
const samples = [
  { name: "Website redesign", hint: "Two dates and an exclusion", icon: Globe, text: example },
  {
    name: "Brand identity", hint: "Logo concepts and file formats",
    icon: PenTool,
    text: "Design three logo concepts. Supply SVG files. No website. Deliver by 12 June.",
  },
  {
    name: "Café menu", hint: "Photos and optional ordering",
    icon: Coffee,
    text: "Build a bakery website. Add a menu page. I’ll send the photos. Maybe add online ordering later.",
  },
  {
    name: "Five-page site", icon: CalendarDays, hint: "Page count and clashing dates",
    text: "We need a 5 page website by 1 March. Actually it must be live by 20 February. No blog.",
  },
  {
    name: "College fest", icon: PenTool, hint: "Vague style and a supplied logo",
    text: "Make a cool poster for our college fest ASAP. We will send the logo. No printing.",
  },
];
const tabs = ["Review", "Brief", "Questions"];
import {
  addExcerpt,
  createReview,
  output, clientMessage, greeting, closing,
  evidenceFor,
  reconcile,
  type Decision,
} from "./decisions";
import {Tooltip,ControlGuide} from "./Tooltip";
import { ReviewSummary } from "./ReviewSummary";
import {Comparison} from "./Comparison";
import { Findings, OutputTools } from "./ReviewTools";
function visiblePatches(r:Review,reply:string){
 return propose(r,reply).filter(p=>!r.deferred?.some(d=>d.source===reply && d.key===p.key && d.quote===p.quote));
}
// Hydration is the only transition. React rechecks the client snapshot on mount.
const subscribeToHydration = () => () => {};
export default function Workspace() {
  const ready = useSyncExternalStore(subscribeToHydration, () => true, () => false);
  const [toggle, setToggle] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const request = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState("");
  const [review, setReview] = useState<Review>();
  const [editing, setEditing] = useState(true);
  const [busy, setBusy] = useState(false);
  const [paused, setPaused] = useState<string>();
  const [invalid, setInvalid] = useState("");
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const sync = () => setOffline(!navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
  const [available, setAvailable] = useState(false);
  const [ai, setAI] = useState(false);
  useEffect(() => {
    let controller: AbortController | undefined;
    const refresh = async () => {
      controller?.abort();
      const current = new AbortController();
      controller = current;
      const timer = setTimeout(() => current.abort(), 8000);
      try {
        const response = await fetch("/api/capabilities", {
          signal: current.signal,
          cache: "no-store",
        });
        const enabled = response.ok && (await response.json())?.gemini === true;
        if (!current.signal.aborted) {
          setAvailable(enabled);
          if (!enabled) setAI(false);
        }
      } catch {
        // Local review stays usable until connectivity returns.
      } finally {
        clearTimeout(timer);
      }
    };
    void refresh();
    window.addEventListener("online", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      controller?.abort();
      window.removeEventListener("online", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  const [save, setSave] = useState<boolean | Snapshot>(false);
  const [notice, setNotice] = useState("");
  const [tab, setTab] = useState(0);
  const [reply, setReply] = useState("");
  const [previewing, setPreviewing] = useState(false);
  const changes = useMemo(() => review && previewing ? visiblePatches(review,reply) : [], [review,reply,previewing]);
  const [previous, setPrevious] = useState<ReplyUndo>();
  const [selected, setSelected] = useState<Decision>();
  const origin = useRef<HTMLButtonElement | null>(null);
  const draft = useRef<HTMLTextAreaElement>(null);
  const source = useRef<HTMLDivElement>(null);
  const started = useRef(false);
  const snapshot = useMemo(() => ({ text, review, reply }), [text, review, reply]);
  const { ask, confirmation } = useConfirmation();
  async function loadSample(sample: string) {
    if (
      text.trim() &&
      text !== sample &&
      !samples.some((s) => s.text === text) &&
      !(await ask("Replace your request?", "The example will replace the text in the editor.", "Use example"))
    )
      return;
    started.current = true;
    setEditing(true);
    setInvalid("");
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
    const id = setTimeout(() => setNotice(""), notice === "Copied" || notice.startsWith("Added") ? 2100 : 4000);
    return () => clearTimeout(id);
  }, [notice]);
  async function submit() {
    if (busy || text.length > 10000) return;
    let rows = analyze(text);
    const error = requestError(text, rows);
    setInvalid(error);
    if (error) {
      request.current?.focus();
      return;
    }
    if (review && !(await ask("Replace this review?", "A new review will replace your current decisions, edits and replies.", "Replace review"))) return;
    started.current = true;
    let mode = offline ? "Offline · Local review" : "Local review";
    if (available && ai && !offline) {
      const controller = new AbortController();
      pending.current = controller;
      setBusy(true);
      try {
        const response = await fetch("/api/review", {
          method: "POST",
          body: JSON.stringify({ text, mode: "gemini" }),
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
        if (data.mode !== "gemini" || !Array.isArray(data.rows) || !data.rows.some((r: {corroborated?: boolean; suggested?: boolean}) => r.corroborated === true || r.suggested === true))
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
        mode = "Local review · Gemini checked";
      } catch {
        if (controller.signal.aborted) return;
        mode = "Gemini unavailable · Local review used. Your message is unchanged.";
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

    setPaused(undefined);
    setReview(
      createReview({ text, rows, mode, approved: [], replies: [], edits: {} }),
    );
    setCollapsed(false);
    navigateTo(1);
    setPreviewing(false);
    setReply("");
    setSelected(undefined);
    setPrevious(undefined);
  }
  async function update(next: Review) {
    if (!review) return false;
    // Reconcile into a candidate first. Apply it only after all edits are reviewed.
    const warnings: string[] = [];
    const result = reconcile(review, next, (field, removed, added) => {
      warnings.push(
        `Your ${field} has custom wording.\nOriginal lines affected\n${removed.join("\n")}\n\nNew lines\n${added.join("\n") || "(none)"}`,
      );
      return true;
    });
    if (warnings.length && !(await ask(
      "Apply matching changes?",
      "Your custom wording will stay. Check the result for outdated details.\n\n" + warnings.join("\n\n"),
      "Apply changes",
    ))) return false;
    if (result === review) return false;
    setPreviewing(false);
    setReview({ ...result, revision: (review.revision ?? 0) + 1 });
    return true;
  }
  function editOutput(value: string) {
    if (notice === "Copied") setNotice("");
    if (!review) return;
    setPreviewing(false);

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
    setEditBrief(false);
    setCollapsed(false);
    setDetached(true);
    setSave(false);
    setPaused(undefined);
    setInvalid("");
    setText(item.text);
    setReview(item.review);
    setEditing(!item.review || item.text !== item.review.text);
    setReply(item.reply);
    setTab(0);
    setPreviewing(false);
    setSelected(undefined);
    setPrevious(undefined);
    setAI(false);
    setToggle(false);
    setNotice("Opened “" + item.name + "”");
    window.scrollTo(0, 0);
  }
  async function reset() {
    if ((review || text) && !(await ask("Start a new brief?", detached ? "This clears the editor. Saved briefs and your remembered draft will stay." : "This clears the editor and its remembered draft. Named briefs will stay.", "Clear editor")))
      return;
    started.current = true;
    pending.current?.abort();
    setCurrent(undefined);
    setSave(false);
    setReview(undefined);
    setPreviewing(false);
    setPrevious(undefined);
    setReply("");
    setSelected(undefined);
    setPaused(undefined);
    setInvalid("");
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
    setEditBrief(false);
    if (window.innerWidth <= 1050) setCollapsed(index >= 2);
    if (notice === "Copied" || notice.startsWith("Added")) setNotice("");
    setEditing(index === 0);
    if (index) setTab(index - 1);
    setToggle(false);
    requestAnimationFrame(() => {
      const current = document.querySelector<HTMLElement>('.steps [aria-current="step"]');
      current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    });
  }
  const [editBrief, setEditBrief] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const value = review && tab ? output(review, tab) : "";
  const exported = tab === 2 ? clientMessage(value) : value;
  const copied = notice === "Copied";
  function startEdit() {
    setEditBrief(true);
    requestAnimationFrame(() => draft.current?.focus());
  }
  async function copyOutput() {
    try {
      await navigator.clipboard.writeText(exported);
      setNotice("Copied");
    } catch {
      if (tab === 1) flushSync(() => setEditBrief(true));
      draft.current?.focus();
      draft.current?.select();
      setNotice("Clipboard unavailable. Text selected. Use Copy.");
    }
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
          {step === 1 ? (
            <button onClick={() => {
              const box = document.getElementById("reply");
              box?.focus({preventScroll: true});
              box?.scrollIntoView({block: "center"});
            }}>Paste client reply</button>
          ) : (
            <button disabled={!exported.trim()} onClick={copyOutput}>
              {copied ? <Check aria-hidden /> : <Copy aria-hidden />} {copied ? "Copied" : "Copy"}
            </button>
          )}
          {step < tabs.length && (
            <button className="primary" onClick={() => navigateTo(step + 1)}>
              Next <ArrowRight />
            </button>
          )}
        </div>
      )}
    </div>
  );
  return (
    <>
      {confirmation}
      <Tooltip />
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
          {samples.map(({ icon: Icon, name, text, hint }) => (
            <button className="exampleChoice" key={name} onClick={() => loadSample(text)} disabled={busy}>
              <Icon />
              <span>{name}<span>{hint}</span></span>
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
              {(text || review) && <button onClick={reset}>Start over</button>}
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
                      Paste “Need a portfolio site. No payments.” Check the quote
                      and add the portfolio site to your checklist. Payments stay
                      outside the brief’s tasks. Send the open questions, then
                      paste the reply and approve each change.
                    </Dialog.Description>
                    <Dialog.Description>
                      Local rules run in this browser. Optional Gemini sends
                      the whole request and matching phrases to Google through
                      our server. Replies and draft edits stay here. Check each
                      suggestion against the original words.
                    </Dialog.Description>
                    <ControlGuide />
                    <Dialog.Close className="primary">Got it</Dialog.Close>
                  </Dialog.Content>
                </Dialog.Portal>
              </Dialog.Root>
            </nav>
          </header>
          <main>
            <div className="saving">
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
                      onChange={async (e) => {
                        const checked = e.target.checked;
                        if (detached && checked) {
                          if (!(await ask("Replace remembered draft?", "This editor will replace the draft remembered on this device. Named briefs will stay.", "Replace draft"))) return;
                          setDetached(false);
                        }
                        started.current = true;
                        setSave(checked);
                        if (!checked)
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
            </div>
            {editing || !review ? (
              <section id="start">
                <div className="sheet">
                  <div className="intro">
                    <RequestDrawing />
                    <h1>New <em>brief</em></h1>
                    <p>
                      Freelancers, turn a client message into a project brief.
                    </p>
                  </div>
                  <div className="guide">1. Paste &nbsp; · &nbsp; 2. Check &nbsp; · &nbsp; 3. Send questions</div>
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
                      readOnly={!ready}
                      aria-busy={!ready}
                      ref={request}
                      onKeyDown={(e) => {
                        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                          e.preventDefault();
                          if (canResume) navigateTo(1);
                          else void submit();
                        }
                      }}
                      disabled={busy}
                      aria-invalid={!!invalid || text.length > 10000}
                      required
                      value={text}
                      onChange={(e) => {
                        started.current = true;
                        setInvalid("");
                        setText(e.target.value);
                      }}
                      placeholder="Paste a client email or message here…"
                    />
                    {offline && <p role="status">You’re offline. Local review still works while this page is open.</p>}
                    {invalid && <p className="validation" role="alert">{invalid}</p>}
                    {!text.trim() && !invalid && <small>Paste a client request in English, such as “Need a portfolio site”.</small>}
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
                          "Review request"
                        )}
                        <ArrowRight />
                      </button>
                    </div>
                    {paused !== undefined && canResume && (
                      <button type="button" disabled={busy} onClick={() => {
                        setText(paused);
                        setInvalid("");
                        setPaused(undefined);
                        request.current?.focus();
                      }}>Restore edited request</button>
                    )}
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
                          if (!canResume) setPaused(text);
                          setInvalid("");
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
                      ? "Gemini sends the full request and matched phrases to Google. Remove private details first."
                      : "Local review uses English rules in your browser. Nothing is sent to Google."}
                  </div>

                </div>
              </section>
            ) : (
              <section id="work">
                <div className="line">
                  <h1 style={{ fontSize: 32 }}>{["Project review", "Project brief", "Client questions"][tab]}</h1>
                  <button onClick={() => setEditing(true)}>Edit request</button>
                </div>
                <div className="guide">
                  {["Check each quote and add the tasks you agree to.", "Check the wording before copying or downloading your brief.", "Edit these questions and send them to your client."][tab]}
                  {tab === 0 && <p>Confirmed means clearly stated. Unclear needs a decision. Missing means the client left a detail out. Excluded stays out of the work.</p>}
                </div>
                {tab === 0 && <ReviewSummary review={review}/>}
                {progress}
                <div className="columns">
                  <section className="context">
                    <div className="paper sourceCard" ref={source}>
                      <button className="sourceToggle" aria-expanded={!collapsed} aria-controls="messageContent" onClick={() => setCollapsed(!collapsed)}>
                        <MessageSquareText /> Client message <ChevronDown />
                      </button>
                      <div id="messageContent" hidden={collapsed}>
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
                          onClick={async () => {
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
                            if (await update(next)) {
                              setTab(0);
                              setNotice("Added for review.");
                            }
                          }}
                        >
                          Add a missed point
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
                    </div>
                    <div className="paper replyCard">
                      <label htmlFor="reply">Client reply</label>
                      <textarea
                        autoComplete="off"
                        id="reply"
                        value={reply}
                        aria-invalid={reply.length > 10000}
                        onChange={(e) => {
                          setReply(e.target.value);
                          setPreviewing(false);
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
                          const proposals = visiblePatches(review, reply);
                          setPreviewing(true);
                          if (!proposals.length)
                            setNotice(
                              "Brief unchanged. No new clear change was found. Try a specific date, quantity or task.",
                            );
                        }}
                      >
                        Preview changes →
                      </button>
                      <Comparison review={review} changes={changes}
                        approve={async row=>{
                          const next=acceptPatch(review,row,reply);
                          if(next!==review && await update(next)){
                            setPrevious({before:review,targets:row.targets});
                            setSelected(undefined);
                            setPreviewing(true);
                            setNotice("Change approved.");
                          }
                        }}
                        decide={async (row,state)=>{
                          if(await update(deferPatch(review,row,state))){
                            setPreviewing(true);
                            setNotice(state==="pending"?"Saved as pending.":"Change rejected.");
                          }
                        }}
                        reopen={async item=>{
                          if(reply && reply!==item.source && !await ask("Replace reply?", "This restores the earlier message in the reply box.", "Restore reply"))return;
                          const next={...review,deferred:review.deferred?.filter(d=>d!==item)};
                          if(await update(next)){
                            setReply(item.source);
                            setPreviewing(true);
                            if(!visiblePatches(next,item.source).length)setNotice("No changes remain for that message.");
                          }
                        }}
                      />
                      {previous && (
                        <button
                          onClick={async () => {
                            if (!await update(undoReply(review, previous))) return;
                            setPrevious(undefined);
                            setSelected(undefined);
                            setPreviewing(false);
                          }}
                        >
                          Undo last approval
                        </button>
                      )}
                    </div>
                  </section>
                  <section className="results" key={tab}>
                    {tab === 0 ? (
                      <Findings
                        notify={setNotice}
                        ask={ask}
                        review={review}
                        update={update}
                        selected={selected}
                        trace={(d, button) => {
                          setCollapsed(false);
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
                        {tab === 1 && !editBrief && <DocumentView value={value} edit={startEdit} />}
                        {tab === 2 && value.trim() && <p className="salutation">{greeting}</p>}
                        <textarea
                          hidden={tab === 1 && !editBrief}
                          onCopy={e => {
                            const el = e.currentTarget;
                            if (tab === 2 && el.selectionStart === 0 && el.selectionEnd === value.length) {
                              e.preventDefault();
                              e.clipboardData.setData("text/plain", exported);
                            }
                          }}
                          ref={draft}
                          autoComplete="off"
                          id="draft"
                          aria-label="Editable output"
                          value={value}
                          onChange={(e) => editOutput(e.target.value)}
                        />
                        {tab === 2 && value.trim() && <p className="salutation">{closing}</p>}
                        <div className="line actions">
                          {tab === 1 && editBrief && <button className="primary" onClick={() => setEditBrief(false)}>Done editing</button>}
                          <button
                            onClick={async () => {
                              if (await ask("Restore suggested text?", "This replaces your edits to the " + (tab === 1 ? "brief" : "questions") + " with the latest generated text.", "Restore text")) {
                                const edits = { ...review.edits };
                                delete edits[tab];
                                setNotice("Suggested text restored.");
                                setPreviewing(false);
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
                        </div>
                        <ShareExport
                          value={exported}
                          brief={tab === 1}
                          notify={setNotice}
                          copy={copyOutput}
                          copied={copied}
                        />
                      </div>
                    )}
                  </section>
                </div>
              </section>
            )}

          </main>
        </div>
      </div>
      {!editing && value.trim() && (
        <section className="printDocument">
          <div>BriefReady · {tab === 1 ? "Project brief" : "Client questions"}</div>
          <pre>{exported}</pre>
        </section>
      )}
      <div id="notice" role="status">
        {notice}
      </div>
    </>
  );
}
