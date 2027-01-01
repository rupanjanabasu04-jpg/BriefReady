import { useEffect, useState } from "react";

const tips: Record<string, string> = {
  "Restore text": "Replace custom wording with the latest generated document.",
  "Apply changes":
    "Update matching lines. Review your custom wording afterwards.",
  "Clashing dates":
    "Check with your client before choosing one of these dates.",
  "Got it": "Close this guide and return to your work.",
  "Restore reply": "Replace the reply box with the saved client message.",
  "Replace draft": "Remember this workspace in place of the previous draft.",
  "Replace review": "Replace your decisions with a new review of this text.",
  "Use example": "Replace the active request with this sample.",
  "Task wording": "Describe the work without adding excluded items.",
  "New brief":
    "Start a fresh project. You’ll be asked before the editor is cleared.",
  "Client request": "Paste the client’s email or message here in English.",
  "Try an example": "Load a sample message to explore how review works.",
  "Review request":
    "Find tasks, exclusions and unanswered questions in this request.",
  "Review request again":
    "Analyse the request again. Confirm before replacing earlier decisions.",
  "Local review":
    "English rules run in this browser. No client text goes to Google.",
  "Use Gemini":
    "Send the request and matching phrases to Google to check for additional work.",
  "Remember draft":
    "Save this editor in this browser so you can resume after a refresh.",
  "My briefs": "Save, reopen, rename or delete named briefs on this device.",
  "Review scope":
    "Check quotes and approve the tasks that belong in your brief.",
  Confirmed:
    "The client stated this clearly. You still decide whether to include a task.",
  Unclear: "Ask the client to clarify this before you agree.",
  Missing: "The request left out a detail needed for this project.",
  Excluded: "Keep this work outside the agreed checklist.",
  "Check quote":
    "Compare this suggestion with the original words before adding it.",
  "Source quote": "Highlight these exact words in the request or reply.",
  "Add to checklist": "Approve this task and include it in your brief.",
  "Add all confirmed":
    "Add all eligible tasks together. Check model-only suggestions individually.",
  Edit: "Change this task’s wording. Approve the new wording separately.",
  "Edit brief":
    "Edit the generated text without changing the tracked decisions.",
  "Save edit": "Save the new label and review it before approving.",
  Reject: "Leave this task off the agreed checklist.",
  "Restore rejected task": "Return this task for review without approving it.",
  "Project brief":
    "Review the agreed work, edit the wording or export your brief.",
  "Client questions":
    "Edit and send questions about the remaining open decisions.",
  "Paste client reply": "Jump to the reply box and paste the client’s answer.",
  "Client reply":
    "Paste an answer here to compare it with the current agreement.",
  "Preview changes":
    "Compare the reply with your brief before changing anything.",
  Approve: "Apply only this proposed change. Other decisions stay as they are.",
  "Keep pending":
    "Save this proposal for later without changing the agreed work.",
  "Reject change": "Set this proposal aside. You can review it again later.",
  "Review again": "Recheck this saved proposal against the current scope.",
  "Undo last approval":
    "Reverse the last approved reply change while keeping unrelated decisions.",
  Undo: "Remove only tasks added by your last group approval.",
  "Copy brief": "Copy the current brief, including your edits.",
  "Copy questions": "Copy the visible questions with a greeting and closing.",
  "Download PDF": "Download the active document with your latest edits.",
  WhatsApp: "Open WhatsApp with the prepared text. You decide when to send it.",
  Email: "Open your email app with the current text ready to review.",
  "Save .txt": "Save the active document as plain text.",
  "Print / Save PDF":
    "Use the browser’s print dialog for the current document.",
  "Start over":
    "Clear the active editor after confirmation. Named briefs stay saved.",
  Readiness:
    "See which checks passed and which details would improve completeness.",
  "Scope changes":
    "Compare new work with approved tasks before agreeing to budget or timing changes.",
  "Risk alerts":
    "Check the evidence and suggested questions for unresolved issues.",
  Comparison: "Check what would change before approving this item.",
  "Reply history": "Read the messages behind approved changes.",
  "Add a missed point":
    "Select unique words in the request to propose a task for approval.",
  "Edit request": "Return to the original message to make changes.",
  "Return to brief":
    "Go back to the reviewed version. Edited input stays recoverable in this session.",
  "Restore edited request": "Bring back the last unsent edits to the request.",
  "Restore suggested text":
    "Replace manual wording with the latest generated text after confirmation.",
  "Move question up": "Move the line containing the cursor one place earlier.",
  "Move question down": "Move the line containing the cursor one place later.",
  "Client message": "Show or hide the source message.",
  "Back to finding": "Return to the finding that opened this quote.",
  "Toggle navigation": "Open or close the workspace sidebar.",
  "Close navigation": "Close the sidebar without changing your work.",
  "View on GitHub": "Open the project repository in a new tab.",
  "How it works": "See a short example and help for controls on this screen.",
  "Close my briefs": "Close the saved projects panel.",
  "Save brief": "Store a named copy of this workspace in this browser.",
  "Save as new": "Save a separate copy without replacing the opened brief.",
  "Open brief": "Replace the editor with this saved brief after confirmation.",
  "Rename brief": "Change the saved name without changing the contents.",
  "Delete brief":
    "Remove this saved copy. Undo is available until you leave or reload.",
  "Search briefs": "Find saved projects by name or request text.",
  "Brief name": "Choose a name for this saved project.",
  "New name": "Enter a replacement name for this brief.",
  "Clear editor":
    "Discard the current editor contents. Named briefs remain saved.",
  "Choose date":
    "Keep this date and remove the competing dates for this stage.",
  Next: "Continue to the next step with your changes.",
  Back: "Return to the preceding step with your changes.",
  Cancel: "Stop this action without applying it.",
  "Done editing": "Return to the formatted brief with your edits.",
  "Checking…": "Wait for this review or use Cancel to stop.",
  "Show all": "Display all outstanding questions.",
  "Show first 5": "Return to the first five questions.",
  "Pending and rejected":
    "Review earlier proposals you chose to leave out or decide later.",
  Included: "Already in the checklist. Activate to remove it.",
  "Agreed work": "See the original words behind each approved task.",
  Unchanged: "Show approved tasks untouched by these proposals.",
  Completion: "Mark delivery progress without changing what was agreed.",
  Example: "Load this sample into the editor to try a review.",
  Autosave: "Save edits to this named brief on this device.",
  "Undo delete":
    "Restore the deleted copy if its storage slot is still available.",
  "Save changes": "Update the currently opened named brief.",
  "Editable output":
    "Edit the document text directly. Tracked decisions stay separate.",
};

const selector =
  "button, summary, .repo, .mode, label, #findings b, [data-help], textarea, input[aria-label]";
const aliases: Record<string, string> = {
  Request: "Client request",
  Review: "Review scope",
  Brief: "Project brief",
  Questions: "Client questions",
};
function help(el: HTMLElement) {
  const raw = (
    el.dataset.help ||
    el.getAttribute("aria-label") ||
    el.textContent ||
    ""
  )
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[←\d ]+| →$/g, "");
  let name =
    el.id === "request"
      ? "Client request"
      : el.id === "reply"
        ? "Client reply"
        : el.matches(".quote")
          ? "Source quote"
          : el.matches(".exampleChoice")
            ? "Example"
            : el.matches("#output label")
              ? "Completion"
              : raw;
  if (name.startsWith("Undo delete ")) name = "Undo delete";
  if (el.matches(".steps button")) name = aliases[name] ?? name;
  if (name === "Edit" && el.closest(".document")) name = "Edit brief";
  if (name === "Copy")
    name = document
      .querySelector(".steps [aria-current]")
      ?.textContent?.includes("Brief")
      ? "Copy brief"
      : "Copy questions";
  if (el.closest(".library") && /^(Open|Rename|Delete) /.test(name))
    name = name.split(" ")[0] + " brief";
  if (el.closest(".dateChoices") && name.startsWith("Use "))
    name = "Choose date";
  name =
    Object.keys(tips).find(
      (k) =>
        name === k ||
        name.startsWith(k + " ·") ||
        (!tips[name] && name.startsWith(k + " ")),
    ) ?? name;
  let description = Object.hasOwn(tips, name) ? tips[name] : "";
  if (el.matches(":disabled")) {
    if (el.closest(".sharePanel") || raw === "Copy")
      description =
        "Add text to this document before copying, sharing or downloading.";
    else if (name === "Review request" || name === "Preview changes") {
      const id = name === "Review request" ? "request" : "reply";
      const n =
        (document.getElementById(id) as HTMLTextAreaElement)?.value.length ?? 0;
      description =
        n > 10000
          ? "Shorten the " + id + " to 10,000 characters first."
          : "Paste a client " +
            (id === "request" ? "message" : "reply") +
            " first.";
    } else if (el.closest(".steps, .sidebar"))
      description = "Review the current request first to unlock this step.";
    else if (name === "Add all confirmed")
      description = "No eligible tasks remain for group approval.";
    else if (name === "Choose date")
      description = "Ask the client to provide one unique date in a reply.";
    else if (name === "Save edit")
      description = "Enter a task that does not overlap excluded work.";
    else if (el.closest(".library")) description = "Enter a brief name first.";
    else if (name === "Undo")
      description = "There are no recent changes to undo.";
  }
  return { name, description };
}

// Touch and keyboard users can look up disabled controls without activating them.
export function ControlGuide() {
  const [entries, setEntries] = useState<[string, string][]>([]);
  return (
    <details
      className="controlGuide"
      onToggle={(e) => {
        if (!e.currentTarget.open) return;
        const items = new Map<string, string>();
        document
          .querySelectorAll<HTMLElement>(".shell :is(" + selector + ")")
          .forEach((el) => {
            const { name, description } = help(el);
            if (el.getClientRects().length && description)
              items.set(name, description);
          });
        setEntries([...items]);
      }}
    >
      <summary>Help for this screen</summary>
      {entries.map(([name, description]) => (
        <p key={name}>
          <strong>{name}</strong> · {description}
        </p>
      ))}
    </details>
  );
}

// One floating description for the whole workspace, including portalled dialogs.
export function Tooltip() {
  useEffect(() => {
    const tip = document.createElement("div");
    tip.id = "context-help";
    tip.role = "tooltip";
    tip.hidden = true;
    // Keep fixed positioning outside transformed dialogs, with an accessible
    // landmark only while help is on screen.
    const region = document.createElement("div");
    region.role = "region";
    region.setAttribute("aria-label", "Control help");
    region.append(tip);
    let described: HTMLElement | undefined,
      target: HTMLElement | undefined,
      timer = 0,
      fade = 0,
      tabbing = false;
    function hide() {
      clearTimeout(timer);
      if (described) {
        const ids = (described.getAttribute("aria-describedby") || "")
          .split(" ")
          .filter((id) => id && id !== tip.id);
        if (ids.length)
          described.setAttribute("aria-describedby", ids.join(" "));
        else described.removeAttribute("aria-describedby");
        described = undefined;
      }
      target = undefined;
      region.setAttribute("aria-hidden", "true");
      tip.classList.remove("visible");
      clearTimeout(fade);
      fade = window.setTimeout(() => {
        tip.hidden = true;
        region.remove();
      }, 120);
    }
    function position() {
      if (!target || tip.hidden) return;
      const r = target.getBoundingClientRect();
      if (!target.isConnected || r.bottom < 0 || r.top > innerHeight) {
        hide();
        return;
      }
      const mid = r.left + r.width / 2;
      const x = Math.max(
        8,
        Math.min(mid - tip.offsetWidth / 2, innerWidth - tip.offsetWidth - 8),
      );
      const above =
        r.top > tip.offsetHeight + 16 || r.top > innerHeight - r.bottom;
      const y = above ? r.top - tip.offsetHeight - 10 : r.bottom + 10;
      tip.style.left = x + "px";
      tip.style.top =
        Math.max(8, Math.min(y, innerHeight - tip.offsetHeight - 8)) + "px";
      tip.style.setProperty(
        "--arrow",
        Math.max(16, Math.min(mid - x, tip.offsetWidth - 16)) + "px",
      );
      tip.classList.toggle("above", above);
    }
    function show(event: Event) {
      if (event instanceof PointerEvent && event.pointerType === "touch")
        return;
      const node = event.target;
      if (!(node instanceof Element)) return;
      if (node === tip) {
        clearTimeout(timer);
        return;
      }
      const el = node.closest<HTMLElement>(selector);
      if (
        !el ||
        (event.type === "focusin" &&
          (!tabbing || !node.matches(":focus-visible")))
      )
        return;
      if (target === el) {
        if (!tip.hidden) clearTimeout(timer);
        return;
      }
      hide();
      if (!help(el).description) return;
      target = el;
      const display = () => {
        if (!el.isConnected || target !== el) return;
        clearTimeout(fade);
        if (!region.isConnected) document.body.append(region);
        region.removeAttribute("aria-hidden");
        tip.textContent = help(el).description;
        tip.hidden = false;
        described =
          el instanceof HTMLLabelElement && el.control ? el.control : el;
        described.setAttribute(
          "aria-describedby",
          [described.getAttribute("aria-describedby"), tip.id]
            .filter(Boolean)
            .join(" "),
        );
        position();
        tip.classList.add("visible");
      };
      if (event.type === "focusin") display();
      else timer = window.setTimeout(display, 400);
    }
    function leave(e: PointerEvent) {
      if (!target) return;
      if (
        e.relatedTarget instanceof Node &&
        (target.contains(e.relatedTarget) || tip.contains(e.relatedTarget))
      )
        return;
      clearTimeout(timer);
      if (tip.hidden) hide();
      else timer = window.setTimeout(hide, 180);
    }
    function key(e: KeyboardEvent) {
      tabbing = e.key === "Tab";
      if (e.key === "Escape" && target) {
        if (!tip.hidden) {
          e.stopPropagation();
          e.preventDefault();
        }
        hide();
      }
    }
    const controller = new AbortController();
    const opts = { capture: true, signal: controller.signal };
    document.addEventListener("pointerover", show, opts);
    document.addEventListener("pointerout", leave, opts);
    document.addEventListener("focusin", show, opts);
    document.addEventListener("focusout", hide, opts);
    document.addEventListener("keydown", key, opts);
    document.addEventListener(
      "pointerdown",
      (e) => {
        tabbing = false;
        if (e.target !== tip) hide();
      },
      opts,
    );
    document.addEventListener("click", hide, opts);
    window.addEventListener("scroll", position, opts);
    window.addEventListener("resize", position, opts);
    return () => {
      controller.abort();
      hide();
      clearTimeout(fade);
      region.remove();
    };
  }, []);
  return null;
}
