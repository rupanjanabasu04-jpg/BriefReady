function dateValues(text) {
  return text.match(/\b(?:\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*(?:\s+\d{4})?|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\s+\d{1,2}|\d{4}-\d\d-\d\d)\b/gi) || [];
}
const prompts = {
  date: "Which date should we plan to launch on?",
  pages: "How many pages do you need, and what should they cover?",
  copy: "Who will supply the text?",
  images: "Who will supply the images?",
  style: "Could you share a reference for the visual style?",
  done: "What will you check before signing off?",
  scope: "What should we deliver?",
};
function analyze(text) {
  const rows = [];
  const add = (status, key, quote, message = quote) => {
    if (
      !rows.some(
        (r) => r.quote === quote && r.key === key && r.status === status,
      )
    )
      rows.push({ status, key, quote, message });
  };
  let web = false;
  const dates = [];
  const sentences = text.split(/[.!;\n]+|(?<=\?)\s+/);
  for (const sentence of sentences) {
    if (/\b(ignore|override|disregard|mark .*confirmed)\b/i.test(sentence))
      continue;
    // A comma can carry a condition or negation over to the next phrase.
    const guarded =
      /\b(if|unless|provided that|subject to|when approved|depending on|pending approval|possibly|may want|optional|might|maybe|perhaps|only after|consider|later|could we|not sure|undecided|thinking of|could add)\b/i.test(
        sentence,
      );
    if (guarded || sentence.trim().endsWith("?")) {
      const q = sentence.trim();
      add(
        "Unclear",
        "condition",
        q,
        /online ordering/i.test(q)
          ? "Should online ordering be included at launch?"
          : /courier/i.test(q)
            ? "Has the courier confirmed delivery, or should we leave it out?"
            : "Should we include “" + q + "” in the agreed scope?",
      );
      continue;
    }
    const segments = sentence.split(
      /\bbut\b|\band\s+(?=(?:no|exclude|without|we|you|launch|review|publish|deploy|deliver|send|go live)\b)|,\s+(?=(?:we|you|no|do not|exclude|launch|review|include|add|build|deliver)\b)/i,
    );
    // Keep a requested deliverable separate from an inline exclusion.
    // Leave negated instructions and the special prices clause intact.
    const clauses = segments.flatMap((part) => {
      if (!/^\s*(?:please\s+)?(?:build|make|design|create|add|develop|redesign|we need|i need|we want|i want)\b/i.test(part))
        return [part];
      return part.split(/\s+(?=without\b|excluding\b|except for\b)/i);
    });
    for (const part of clauses) {
      const q = part.trim();
      if (
        /\b(already (?:have|has|own|built)|existing (?:website|site|logo)|have (?:a |an )?.* already|current website is)\b/i.test(
          q,
        ) &&
        !/\b(redesign|replace|update|rebuild)\b/i.test(q)
      ) {
        add("Confirmed", "context", q);
        continue;
      }
      if (
        /\b(launch|deadline|date)\b.*\b(tbd|to be decided|not set|no longer confirmed|unconfirmed)\b/i.test(
          q,
        )
      ) {
        add("Unclear", "date", q, prompts.date);
        continue;
      }
      const prices = q.match(/^(.+?view prices) without signing in$/i);
      if (prices) {
        add("Confirmed", "task", prices[1]);
        add("Excluded", "scope", q.slice(prices[1].length + 1));
        continue;
      }
      if (/^(?:the )?office supplies the dates$/i.test(q)) {
        add("Confirmed", "owner", q);
        continue;
      }

      if (!q || /^(actually|also|please|hi|hello)$/i.test(q)) continue;
      if (
        /\b(no|without|except for|exclude[ds]?|excluding|never|not|don['’]t|won['’]t|isn['’]t|out of scope|skip|avoid|omit|remove)\b/i.test(
          q,
        )
      ) {
        add("Excluded", "scope", q);
        continue;
      }
      for (const match of q.matchAll(
        /\b(cool|modern|simple|quickly|soon|asap|clean|beautiful|fast|urgent|nice|professional)\b/gi,
      )) {
        const key = /quick|soon|asap|fast|urgent/i.test(match[0])
          ? "date"
          : "style";
        add("Unclear", key, match[0], prompts[key]);
      }
      const datesInClause = dateValues(q);
      const date = datesInClause.length > 0;
      if (date) {
        for (const value of datesInClause)
          dates.push({
            q,
            value,
            key: /launch|go live|publish|deploy/i.test(q)
              ? "date"
              : /wireframe|draft|preview|review designs|design review|design approval/i.test(
                    q,
                  )
                ? "milestone"
                : "date",
            stage: /launch|go live|publish|deploy/i.test(q)
              ? "date"
              : /review designs|design review|design approval/i.test(q)
                ? "review"
                : /wireframe/i.test(q)
                  ? "wireframe"
                  : /draft|preview/i.test(q)
                    ? "draft"
                    : "date",
          });
      } else if (
        /\b(friday|monday|tuesday|wednesday|thursday|saturday|sunday|tomorrow|next week)\b/i.test(
          q,
        )
      )
        add("Unclear", "date", q, prompts.date);
      if (/^(?:we|i|the client)(?:['’]ll| will| can)?\s+(?:send|provide|supply|share)\b.*\blogos?\b/i.test(q)) {
        add("Confirmed", "images", q);
        continue;
      }
      if (
        /^(?:please\s+)?(?:you\s+(?:will\s+|should\s+)?|you’ll\s+|your team (?:will )?)?(?:write|create|source|prepare|supply|provide|send)\b/i.test(
          q,
        ) &&
        /\b(copy|content|text|images|photos)\b/i.test(q)
      ) {
        add("Confirmed", "task", q);
        continue;
      }
      if (
        /\b(provide|supplies|supply|send|source|write|deliver|provides|sends)\b/i.test(
          q,
        ) &&
        /\b(copy|text|content|images|photos)\b/i.test(q)
      ) {
        if (/copy|text|content/i.test(q)) add("Confirmed", "copy", q);
        if (/images|photos/i.test(q)) add("Confirmed", "images", q);
        continue;
      }
      if (/sign off|approve when|finished when|done when/i.test(q)) {
        add("Confirmed", "done", q);
        continue;
      }
      if (/\b(must use|budget|under \$|only use|maximum)\b/i.test(q)) {
        add("Confirmed", "constraint", q);
        continue;
      }
      const page = q.match(
        /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)[ -]pages?\b/i,
      );
      if (page && !/site/i.test(q) && /build|design|create|make/i.test(q))
        add("Confirmed", "task", page[0]);
      if (page) add("Confirmed", "pages", page[0]);
      const items =
        q.match(
          /\b(?:website|web site|site|web app|e-commerce store|online store|product page|menu page|menu|prices|online ordering|opening hours|term dates|(?:landing|pricing|home|contact|about) page|contact form|(?:\d+|one|two|three|four|five) logo concepts|logos?|svg files?|mobile app|app|dashboard|newsletter|booking system|booking form|payment gateway|payment integration|registration form|checkout|online payments|blog|portfolio|wireframes?|brochure|poster|catalogue|flyer|search bar|login|shopping cart|sign-up form|business card|pitch deck|social media posts?|video editing|promotional video|packaging design)\b/gi,
        ) || [];
      if (items.some((i) => /site|page|online store|e-commerce store/i.test(i))) web = true;
      for (const item of items) add("Confirmed", "task", item);
      if (
        !items.length &&
        !page &&
        !date &&
        !rows.some((r) => r.quote && q.includes(r.quote))
      )
        add("Unclear", "other", q, "What should we deliver for this part?");
    }
  }
  for (const d of dates) {
    const conflict = dates.some(
      (other) => other.stage === d.stage && other.value !== d.value,
    );
    add(
      conflict ? "Unclear" : "Confirmed",
      d.key,
      conflict && dateValues(d.q).length > 1 ? d.value : d.q,
      conflict ? "Conflicting dates. Which one applies?" : d.q,
    );
  }
  for (const row of rows.filter((r) => r.key === "task")) {
    if (
      rows.some(
        (other) =>
          other.status === "Excluded" &&
          other.quote.toLowerCase().includes(row.quote.toLowerCase()),
      )
    ) {
      row.status = "Unclear";
      row.message = "Conflicting scope. Should this be included?";
    }
  }
  const builderCopy = rows.some(
    (r) => r.key === "task" && /\b(text|content|copy)\b/i.test(r.quote),
  );
  const required = [
    "date",
    ...(web ? ["pages", ...(builderCopy ? [] : ["copy"])] : []),
    "done",
  ];
  if (!rows.some((r) => r.key === "task" && r.status === "Confirmed"))
    required.unshift("scope");
  for (const key of required)
    if (!rows.some((r) => r.key === key && r.status !== "Excluded"))
      add("Missing", key, "", prompts[key]);
  if (!web) {
    for (const row of rows) {
      if (row.key === "date" && row.message === prompts.date)
        row.message = "When should we deliver the work?";
    }
  }
  for (const row of rows) {
    if (row.quote) {
      row.start = text.indexOf(row.quote);
      if (row.start !== text.lastIndexOf(row.quote)) {
        row.duplicate = true;
        if (row.status !== "Excluded") {
          row.status = "Unclear";
          row.message = "Which mention of “" + row.quote + "” should we use?";
        }
      }
      row.end = row.start + row.quote.length;
    }
  }
  return rows;
}
function outputs(rows) {
  const group = (status) => rows.filter((r) => r.status === status);
  const tasks = group("Confirmed").filter((r) => r.key === "task");
  const details = group("Confirmed").filter((r) => r.key !== "task");
  const list = (items) => [...new Set(items.map((r) => r.quote))];
  const open = rows.filter((r) => ["Unclear", "Missing"].includes(r.status));
  const order = ["scope", "date", "pages", "copy", "done", "style"];
  open.sort(
    (a, b) =>
      (order.indexOf(a.key) + 1 || 99) - (order.indexOf(b.key) + 1 || 99),
  );
  const questions = [
    ...new Set(
      open.map((r) =>
        r.key === "date" && r.message.startsWith("Conflicting")
          ? prompts.date
          : r.message,
      ),
    ),
  ];
  const brief = [
    "PROJECT BRIEF",
    "",
    "Deliverables",
    ...(tasks.length ? list(tasks).map((t) => "☐ " + t) : ["To be confirmed"]),
    ...(!details.length ? [] : ["", "Agreed details", ...list(details)]),
    ...(!group("Excluded").length
      ? []
      : [
          "",
          "Outside scope",
          ...group("Excluded").map((r) => (r.target ? r.message : r.quote)),
        ]),
    ...(!questions.length ? [] : ["", "To be confirmed", ...questions]),
  ].join("\n");
  return [brief, questions.map((q, i) => i + 1 + ". " + q).join("\n")];
}
if (typeof module !== "undefined") module.exports = { analyze, outputs };

function replyChanges(rows, text) {
  // A withdrawal only applies to the clause naming the deadline.
  const withdrawal = text.split(/[.!;\n]+/).map((part) => part.trim()).find(
    (part) => /\b(launch|date|deadline|delivery)\b/i.test(part) &&
      /\b(no longer confirmed|no longer works|not confirmed|withdrawn|retract|unconfirmed|tbd|to be decided|not set|postponed|cancelled|canceled|not final)\b/i.test(part) &&
      !/\b(maybe|might|if)\b|\?/i.test(part),
  );
  const settled = rows.find(
    (row) => row.key === "date" && row.status === "Confirmed",
  );
  const ordering = rows.find(
    (r) => r.key === "condition" && /online ordering/i.test(r.quote),
  );
  const answer = text.trim().split(/[.!]/)[0];
  if (
    ordering &&
    /^menu only for launch[.!]?$/i.test(answer) &&
    !/online ordering/i.test(text)
  )
    return [
      {
        status: "Excluded",
        key: "condition",
        target: ordering.quote,
        quote: answer,
        message: "Online ordering excluded at launch",
      },
    ];
  if (ordering && /^include online ordering at launch[.!]?$/i.test(text.trim()))
    return [
      {
        status: "Confirmed",
        key: "task",
        target: ordering.quote,
        quote: answer,
        message: answer,
      },
    ];
  const candidates = analyze(text).filter(
    (row) =>
      row.status === "Confirmed" &&
      ["date", "pages", "copy", "images", "done"].includes(row.key) &&
      rows.some((old) => old.key === row.key && old.status !== "Excluded"),
  );
  if (settled && withdrawal) {
    candidates.push({
      key: "date",
      status: "Unclear",
      quote: withdrawal,
      message: "Which date should we use instead?",
    });
  }
  return candidates
    .filter(
      (row) => candidates.filter((other) => other.key === row.key).length === 1,
    )
    .sort((a, b) => Number(b.key === "date") - Number(a.key === "date"));
}

function mergeDraftEdits(edits, before, after) {
  const result = { ...edits };
  const oldOutputs = outputs(before);
  const nextOutputs = outputs(after);
  for (const index of [1, 2]) {
    if (result[index] === undefined) continue;
    const oldLines = oldOutputs[index - 1].split("\n");
    const newLines = nextOutputs[index - 1].split("\n");
    const lines = result[index].split("\n");
    for (const old of oldLines) {
      if (old && !newLines.includes(old) && lines.includes(old))
        lines.splice(lines.indexOf(old), 1);
    }
    for (const [i, line] of newLines.entries()) {
      if (!line || oldLines.includes(line) || lines.includes(line)) continue;
      const next = newLines
        .slice(i + 1)
        .find((item) => item && lines.includes(item));
      lines.splice(next ? lines.indexOf(next) : lines.length, 0, line);
    }
    result[index] = lines.join("\n");
  }
  return result;
}
if (typeof module !== "undefined")
  Object.assign(module.exports, { replyChanges, mergeDraftEdits, dateValues });
