import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { saveBrief, type Brief, type Snapshot } from "./briefs";
import { writeDraft } from "./drafts";

type Result = { snapshot: Snapshot; error?: string };

function Indicator({
  result,
  snapshot,
}: {
  result?: Result;
  snapshot: Snapshot;
}) {
  const settled = result?.snapshot === snapshot;
  return (
    <span className="saveState" aria-live="polite">
      {!settled ? (
        "Saving…"
      ) : result.error ? (
        result.error
      ) : (
        <>
          <Check aria-hidden="true" />
          Saved
        </>
      )}
    </span>
  );
}

export function DraftStatus({
  snapshot,
  restored,
  notify,
}: {
  snapshot: Snapshot;
  restored?: Snapshot;
  notify: (message: string) => void;
}) {
  // Reading an existing draft must not advance its version in other tabs.
  const [result, setResult] = useState<Result | undefined>(() =>
    restored &&
    restored.review === snapshot.review &&
    restored.text === snapshot.text &&
    restored.reply === snapshot.reply
      ? { snapshot }
      : undefined,
  );
  useEffect(() => {
    if (result?.snapshot === snapshot) return;
    let active = true;
    writeDraft(snapshot)
      .then(() => {
        if (active) setResult({ snapshot });
      })
      .catch((error) => {
        if (!active) return;
        const stale = error.message === "STALE_DRAFT";
        setResult({
          snapshot,
          error: stale
            ? "Not saved · newer draft"
            : "Not saved · check storage",
        });
        notify(
          stale
            ? "A newer draft exists in another tab. Copy your edits before reloading."
            : "Could not save this draft. Copy your work before leaving.",
        );
      });
    return () => {
      active = false;
    };
  }, [snapshot, notify, result]);
  return <Indicator result={result} snapshot={snapshot} />;
}

export function BriefAutosave({
  snapshot,
  current,
  onSaved,
}: {
  snapshot: Snapshot;
  current: Brief;
  onSaved: (brief: Brief) => void;
}) {
  const [enabled, setEnabled] = useState(false);
  const [result, setResult] = useState<Result>();
  useEffect(() => {
    if (!enabled || result?.snapshot === snapshot) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      try {
        const saved = saveBrief(localStorage, current.name, snapshot, current);
        setResult({ snapshot });
        onSaved(saved);
      } catch (error) {
        setResult({
          snapshot,
          error:
            error instanceof Error && error.message === "STALE_BRIEF"
              ? "Not saved · reopen or save a copy"
              : "Not saved · check storage",
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [current, enabled, onSaved, result, snapshot]);
  return (
    <div className="saveControl">
      <label>
        <input
          type="checkbox"
          checked={enabled}
          onChange={(event) => {
            setEnabled(event.target.checked);
            setResult(undefined);
          }}
        />
        Autosave to “{current.name}”
      </label>
      {enabled && <Indicator result={result} snapshot={snapshot} />}
    </div>
  );
}
