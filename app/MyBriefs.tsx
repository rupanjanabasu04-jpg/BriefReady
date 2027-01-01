import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { FolderOpen, Pencil, Trash2, Undo2, X } from "lucide-react";
import {
  checkVersion,
  listBriefs,
  saveBrief,
  restoreBrief,
  type Brief,
  type Snapshot,
} from "./briefs";

type Action = { kind: "Open" | "Delete" | "Rename"; item: Brief };

export default function MyBriefs({
  snapshot,
  current,
  onCurrent,
  onOpen,
  busy,
}: {
  snapshot: Snapshot;
  current?: Brief;
  onCurrent: (item?: Brief) => void;
  onOpen: (item: Brief) => void;
  busy: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Brief[]>([]);
  const [deleted, setDeleted] = useState<Brief[]>([]);
  const [action, setAction] = useState<Action>();
  const [name, setName] = useState("");
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const [warning, setWarning] = useState("");
  const hasWork = !!(snapshot.text.trim() || snapshot.review);
  const visible = items.filter((item) =>
    [item.name, item.text].some((s) =>
      s.toLowerCase().includes(query.trim().toLowerCase()),
    ),
  );

  function refresh() {
    try {
      const result = listBriefs(localStorage);
      setItems(result.items);
      setWarning(
        result.unreadable
          ? "Some briefs could not be read. Their data is unchanged."
          : "",
      );
    } catch {
      setItems([]);
      setWarning(
        "Browser storage is unavailable. You can still review and copy.",
      );
    }
  }
  function changeOpen(next: boolean) {
    setOpen(next);
    if (next) {
      setAction(undefined);
      setMessage("");
      setName("");
      setQuery("");
      refresh();
    }
  }
  function undo(item: Brief) {
    try {
      restoreBrief(localStorage, item);
      setDeleted(list => list.filter(entry => entry.key !== item.key));
      setQuery("");
      setMessage("Restored “" + item.name + "”. Your editor is unchanged.");
    } catch (error) {
      setMessage(error instanceof Error && error.message === "STALE_BRIEF"
        ? "Another copy already exists. Nothing was overwritten."
        : "Could not restore this brief. Check storage and retry before reloading.");
    }
    refresh();
  }
  function apply(update = false) {
    try {
      if (action) {
        const { kind, item } = action;
        checkVersion(localStorage, item);
        if (kind === "Open") {
          onOpen(item);
          setOpen(false);
          return;
        }
        if (kind === "Delete") {
          localStorage.removeItem(item.key);
          if (current?.key === item.key) onCurrent(undefined);
          setDeleted(list => [item, ...list]);
          setMessage("Deleted “" + item.name + "”. Undo is available until reload.");
        } else {
          const renamed = saveBrief(localStorage, name, item, item);
          if (current?.raw === item.raw && current.key === item.key)
            onCurrent(renamed);
          setMessage("Brief renamed.");
          setQuery("");
        }
      } else {
        const saved = saveBrief(
          localStorage,
          update && current ? current.name : name,
          snapshot,
          update ? current : undefined,
        );
        onCurrent(saved);
        setMessage("Saved “" + saved.name + "” on this device.");
        setQuery("");
      }
      setName("");
      setAction(undefined);
      refresh();
    } catch (error) {
      setMessage(
        error instanceof Error && error.message === "STALE_BRIEF"
          ? "This brief changed elsewhere. Reopen it or save a new copy."
          : "Could not complete this action. Check browser storage and available space.",
      );
      setAction(undefined);
      refresh();
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={changeOpen}>
      <Dialog.Trigger disabled={busy} className="libraryTrigger">
        <FolderOpen />
        My briefs
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="panel help library">
          <div className="libraryLine">
            <Dialog.Title>My briefs</Dialog.Title>
            <Dialog.Close aria-label="Close my briefs">
              <X />
            </Dialog.Close>
          </div>
          <Dialog.Description>
            Saved in this browser only. Clearing site data removes your briefs.
          </Dialog.Description>
          {warning && <p role="alert">{warning}</p>}
          {action ? (
            <div key={action.kind}>
              <strong>
                {action.kind} “{action.item.name}”?
              </strong>
              {action.kind === "Rename" ? (
                <input
                  autoFocus
                  aria-label="New name"
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              ) : (
                <p>
                  {action.kind === "Delete"
                    ? "This removes the saved copy. You can undo it in My briefs until you reload or leave this page."
                    : "This replaces the editor contents. Save any changes first. Your remembered draft stays separate."}
                </p>
              )}
              <div className="libraryLine">
                <button
                  autoFocus={action.kind !== "Rename"}
                  onClick={() => {
                    setAction(undefined);
                    setName("");
                  }}
                >
                  Cancel
                </button>
                <button
                  className="primary"
                  disabled={action.kind === "Rename" && !name.trim()}
                  onClick={() => apply()}
                >
                  {action.kind} brief
                </button>
              </div>
            </div>
          ) : (
            <>
              {hasWork && (
                <>
                  {current && (
                    <button className="primary" onClick={() => apply(true)}>
                      Save changes to “{current.name}”
                    </button>
                  )}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      apply();
                    }}
                    className="libraryLine"
                  >
                    <input
                      aria-label="Brief name"
                      placeholder="Brief name"
                      maxLength={100}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                    <button className="primary" disabled={!name.trim()}>
                      {current ? "Save as new" : "Save brief"}
                    </button>
                  </form>
                </>
              )}
              <div role="status">{message}</div>
              {deleted.map(item => (
                <div className="libraryLine deletedBrief" key={item.key}>
                  <span>Deleted “{item.name}”</span>
                  <button aria-label={"Undo delete " + item.name} onClick={() => undo(item)}>
                    <Undo2 aria-hidden />Undo
                  </button>
                </div>
              ))}
              <input
                type="search"
                aria-label="Search briefs"
                placeholder="Search by name or request"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {!visible.length && (
                <p className="empty"><FolderOpen aria-hidden />
                  {items.length
                    ? "No matching briefs."
                    : "No saved briefs yet. Enter a request, then save it here."}
                </p>
              )}
              {visible.map((item) => (
                <div className="libraryLine entry" key={item.key}>
                  <div className="briefPreview">
                    <button
                      aria-describedby={item.key}
                      aria-label={"Open " + item.name}
                      onClick={() => {
                        setMessage("");
                        if (hasWork) setAction({ kind: "Open", item });
                        else {
                          try {
                            checkVersion(localStorage, item);
                            onOpen(item);
                            setOpen(false);
                          } catch {
                            refresh();
                            setMessage(
                              "Could not open this brief. Check the list and try again.",
                            );
                          }
                        }
                      }}
                    >
                      <strong>{item.name}</strong>
                    </button>
                    <span id={item.key}>
                      {new Date(item.updated).toLocaleDateString()} ·{" "}
                      {item.text}
                    </span>
                  </div>
                  <button
                    aria-label={"Rename " + item.name}
                    onClick={() => {
                      setName(item.name);
                      setAction({ kind: "Rename", item });
                    }}
                  >
                    <Pencil />
                  </button>
                  <button
                    aria-label={"Delete " + item.name}
                    onClick={() => setAction({ kind: "Delete", item })}
                  >
                    <Trash2 />
                  </button>
                </div>
              ))}
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
