import { Copy, Download, FileText, Mail, MessageCircle, Printer, Share2 } from "lucide-react";
import { makePdf } from "./pdf";

function download(blob: Blob, name: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  try {
    link.click();
  } finally {
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }
}

export default function ShareExport({ value, brief, notify, select }: {
  value: string;
  brief: boolean;
  notify: (message: string) => void;
  select: () => void;
}) {
  const title = brief ? "Project brief" : "Client questions";
  const name = brief ? "Brief" : "Questions";
  const empty = !value.trim();

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      notify(title + " copied.");
    } catch {
      select();
      notify("Clipboard unavailable. Text selected. Use Copy.");
    }
  }

  function save(pdf: boolean) {
    try {
      const file = pdf ? makePdf(title, value) : new Blob([value], { type: "text/plain;charset=utf-8" });
      download(file, "BriefReady-" + name + (pdf ? ".pdf" : ".txt"));
      notify(title + " download started.");
    } catch {
      notify(pdf ? "Couldn’t create the PDF. Try Print / Save PDF." : "Download failed. Try Copy instead.");
    }
  }

  function share(email: boolean) {
    const app = email ? "email" : "WhatsApp";
    try {
      const url = (email
        ? "mailto:?subject=" + encodeURIComponent(title) + "&body="
        : "https://wa.me/?text=") + encodeURIComponent(value);
      if (url.length > 8000) {
        notify("Too long for a share link. Copy the text or attach the PDF.");
        return;
      }
      if (email) window.location.assign(url);
      else {
        const popup = window.open("about:blank", "_blank");
        if (!popup) throw new Error("Popup blocked");
        popup.opener = null;
        popup.location.replace(url);
      }
      notify("Opening " + app + "… If it doesn’t open, use Copy.");
    } catch {
      notify("Couldn’t open " + app + ". Try Copy instead.");
    }
  }

  return (
    <fieldset className="sharePanel" disabled={empty}>
      <legend><Share2 aria-hidden /> Share &amp; Export</legend>
      <p>{empty ? "Add text above to enable sharing." : brief
        ? "Project brief · Includes your latest edits."
        : "Client questions only · Shares the questions shown above."}</p>
      <div>
        <button className="primary" onClick={copy}><Copy aria-hidden />Copy {name.toLowerCase()}</button>
        <button onClick={() => save(true)}><Download aria-hidden />Download PDF</button>
        <button onClick={() => share(false)}><MessageCircle aria-hidden />WhatsApp</button>
        <button onClick={() => share(true)}><Mail aria-hidden />Email</button>
        <button onClick={() => save(false)}><FileText aria-hidden />Save .txt</button>
        <button onClick={() => window.print()}><Printer aria-hidden />Print / Save PDF</button>
      </div>
    </fieldset>
  );
}
