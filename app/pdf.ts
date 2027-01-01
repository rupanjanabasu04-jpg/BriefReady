// A4 at 216 dpi. Browser text shaping keeps checkboxes and multilingual
// edits intact. Each painted line also gets a selectable Unicode text layer.
const width = 595, height = 842, margin = 48;

function unicodeHex(text: string) {
  let hex = "FEFF";
  for (let i = 0; i < text.length; i++)
    hex += text.charCodeAt(i).toString(16).padStart(4, "0");
  return hex;
}

export function makePdf(title: string, value: string) {
  const canvas = document.createElement("canvas");
  canvas.width = width * 3;
  canvas.height = height * 3;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.scale(3, 3);

  // PDF object 1 is the catalog, 2 the page tree, 3 the selection font.
  const objects: Blob[] = [
    new Blob(["<< /Type /Catalog /Pages 2 0 R >>"]),
    new Blob(),
    new Blob(["<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>"]),
  ];
  const pages: string[] = [];
  let y = 0, layer = "";
  function line(text: string, x: number, baseline: number, size: number, color: string, bold = false) {
    ctx!.font = (bold ? "bold " : "") + size + "px Arial, sans-serif";
    ctx!.fillStyle = color;
    ctx!.fillText(text, x, baseline);
    if (!text.trim()) return;
    const scale = 100 * ctx!.measureText(text).width / (size * 0.6 * text.length);
    layer += "/Span << /ActualText <" + unicodeHex(text) + "> >> BDC\n" +
      "BT /F " + size + " Tf 3 Tr " + scale.toFixed(3) + " Tz " +
      x + " " + (height - baseline) + " Td (" + "x".repeat(text.length) + ") Tj ET\nEMC\n";
  }
  function start() {
    layer = "";
    ctx!.fillStyle = "#ffffff";
    ctx!.fillRect(0, 0, width, height);
    ctx!.fillStyle = "#842655";
    ctx!.fillRect(margin, 47, 23, 3);
    line("BriefReady", 79, 52, 11, "#842655", true);
    line(title, margin, 94, 25, "#372039", true);
    ctx!.fillStyle = "#ead8e3";
    for (const top of [112, 780]) ctx!.fillRect(margin, top, width - margin * 2, 1);
    y = 141;
  }
  function finish() {
    line(title, margin, 802, 9, "#695268");
    line("Page " + (pages.length + 1), 496, 802, 9, "#695268");
    const data = canvas.toDataURL("image/jpeg", 0.95);
    if (!data.startsWith("data:image/jpeg;")) throw new Error("JPEG unavailable");
    const bytes = Uint8Array.from(atob(data.split(",")[1]), c => c.charCodeAt(0));
    const id = objects.length + 1;
    const commands = "q 595 0 0 842 0 0 cm /Image Do Q\n" + layer;
    pages.push(id + " 0 R");
    objects.push(
      new Blob(["<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] " +
        "/Resources << /Font << /F 3 0 R >> /XObject << /Image " + (id + 1) +
        " 0 R >> >> /Contents " + (id + 2) + " 0 R >>"]),
      new Blob(["<< /Type /XObject /Subtype /Image /Width " + canvas.width + " /Height " +
        canvas.height + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " +
        bytes.length + " >>\nstream\n", bytes, "\nendstream"]),
      new Blob(["<< /Length " + commands.length + " >>\nstream\n", commands, "endstream"]),
    );
  }

  start();
  const available = width - margin * 2;
  const segmenter = new Intl.Segmenter();
  const body = title === "Project brief" ? value.replace(/^PROJECT BRIEF\n\n/, "") : value;
  for (const row of body.split(/\r?\n/)) {
    if (!row) { y += 9; continue; }
    const heading = /^(Deliverables|Agreed details|Outside scope|To be confirmed)$/.test(row);
    const size = heading ? 13 : 11;
    function write(text: string) {
      if (y > (heading ? 740 : 762)) { finish(); start(); }
      line(text, margin, y, size, heading ? "#842655" : "#302838", heading);
      y += heading ? 23 : 18;
    }
    ctx.font = (heading ? "bold " : "") + size + "px Arial, sans-serif";
    let part = "";
    for (const token of row.match(/\S+|\s+/gu) ?? []) {
      if (part && ctx.measureText(part + token).width > available) {
        write(part);
        part = "";
      }
      if (ctx.measureText(token).width <= available) part += token;
      else for (const { segment } of segmenter.segment(token)) {
        if (part && ctx.measureText(part + segment).width > available) {
          write(part);
          part = "";
        }
        part += segment;
      }
    }
    if (part) write(part);
  }
  finish();
  objects[1] = new Blob(["<< /Type /Pages /Kids [" + pages.join(" ") + "] /Count " + pages.length + " >>"]);

  // Cross-reference offsets count bytes, including binary JPEG streams.
  const parts = [new Blob(["%PDF-1.7\n%âãÏÓ\n"])];
  let offset = parts[0].size;
  let xref = "xref\n0 " + (objects.length + 1) + "\n0000000000 65535 f \n";
  objects.forEach((object, i) => {
    xref += String(offset).padStart(10, "0") + " 00000 n \n";
    const part = new Blob([String(i + 1), " 0 obj\n", object, "\nendobj\n"]);
    parts.push(part);
    offset += part.size;
  });
  return new Blob([...parts, xref, "trailer\n<< /Size " + (objects.length + 1) +
    " /Root 1 0 R >>\nstartxref\n" + offset + "\n%%EOF\n"], { type: "application/pdf" });
}
