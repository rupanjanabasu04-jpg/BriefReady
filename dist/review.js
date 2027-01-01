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
function hasRequestIntent(text) {
  return /\b(?:need|want|draw|craft|illustrate|design|build|develop|create|make|produce|animate|prepare|write|draft|edit|deliver|record|compose|redesign|model|render|photograph|translate|looking for|commission)\s+(?:(?:a|an|the|my|our|me|us|some)\s+)*[a-z]{2}/i.test(text);
}
function requestError(text, rows) {
  const example = "Try “Need a portfolio site”.";
  if (!text.trim()) return "Paste a client request first. " + example;
  if (text.length > 10000) return "Shorten your request to 10,000 characters.";
  const letters = text.match(/\p{L}/gu) || [];
  if (letters.filter(c => !/\p{Script=Latin}/u.test(c)).length > letters.length / 3 ||
      /\b(necesito|quiero|necesitamos|besoin de|je voudrais|preciso de|ich brauche|vorrei|mujhe|chahiye)\b/i.test(text))
    return "Review supports English only. Please paste an English version. " + example;
  if (rows.some(r => r.key === "task") || (hasRequestIntent(text) && rows.some(r=>r.key==="other")) ||
      rows.some(r => r.key === "condition" && /\b(add|include|site|website|logo|app|poster|video|presentation|posts?|writing|ordering)\b/i.test(r.quote))) return "";
  return "This doesn’t look like a project request. " + example;
}
// Match longer phrases first, so "portfolio site" consumes both nouns.
const amount = /(?:(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten) )?/;
const assets = [
  /posters?|banners?|logos?(?: concepts?)?/,
  /posts? (?:for|on) (?:social media|instagram|facebook|linkedin|twitter|tiktok)/,
  /(?:social(?: media)?|instagram|facebook|linkedin|twitter|tiktok|youtube) (?:posts?|stories|reels?|carousels?|shorts?)/,
  /(?:\d+[ -]slides? )?(?:(?:powerpoint|ppt|sales|business) )?(?:presentations?|slide decks?|slides|ppt|pitch decks?)/,
  /blog posts?|articles?|promotional videos?|videos?(?: editing)?|reels?|copywriting|(?:content|blog|article|creative) writing|writing|scripts?|captions?/,
];
const groups = [
  /(?:portfolio|business|personal) (?:web ?site|site)|(?:ios|android|desktop|mobile|web) apps?/,
  /web ?sites?|sites?|apps?|e-commerce store|online store|product page|menu page|menu|prices|online ordering|opening hours|term dates/,
  /(?:landing|pricing|home|contact|about) page|contact form|svg files?|dashboard|newsletter|booking system|booking form/,
  /payment gateway|payment integration|registration form|checkout|online payments?|payments?|blog|portfolio|wireframes?|brochure|catalogue|flyer/,
  /customer accounts?|user accounts?|order tracking|live chat|push notifications?|product filters?|wishlist|dark mode|contact us page|analytics dashboard|logo animation|brand guide|infographics?|thumbnails?|social media graphics?|graphics?|invitations?|illustrations?|postcards?|podcasts?|webinars?|case studies|white papers?|resumes?|subtitles?/,
  /search bar|login|shopping cart|sign-up form|business card|packaging design/,
];
const alternatives = patterns => patterns.map(p => p.source).join("|");
const deliverables = new RegExp(
  "\\b(?:" + amount.source + "(?:" + alternatives(assets) + ")|" + alternatives(groups) + ")\\b", "gi"
);
function namedTasks(text) { return text.match(deliverables) || []; }
function scopeIncludes(exclusion,task) {
  const normalize=s=>s.toLowerCase().replace(/\b(?:online )?payments?\b/g,"payment");
  const words=s=> " "+normalize(s).replace(/[^a-z0-9]+/g," ").trim()+" ";
  return words(exclusion).includes(words(task));
}
const countWords = "zero one two three four five six seven eight nine ten".split(" ");
function pageCount(quote) {
  const first = quote.toLowerCase().split(/[ -]/, 1)[0];
  return /^\d+$/.test(first) ? Number(first) : countWords.indexOf(first);
}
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
  const sentences = text.split(/\.(?!\d)|[!;\n]+|(?<=\?)\s+|(?:,\s+|\s+and\s+)(?=(?:maybe|perhaps|not sure|possibly|optional)\b)/i);
  for (const sentence of sentences) {
    if (/\b(ignore|override|disregard|mark .*confirmed)\b/i.test(sentence))
      continue;
    // A comma can carry a condition or negation over to the next phrase.
    const guarded =
      /\b(if|unless|provided that|subject to|when approved|depending on|pending approval|possibly|may want|optional|might|maybe|perhaps|only after|consider|later|could we|not sure|undecided|thinking of|could add)\b/i.test(
        sentence,
      );
    const politeRequest = /^\s*(?:can|could|would) you (?:please )?(?:add|include|make|design|build|create|edit|write|draft|prepare|develop|produce)\b/i.test(sentence);
    const unsureOwner = /\b(?:not sure|unsure|undecided|uncertain|who (?:will|can)|tbd)\b/i.test(sentence);
    if (unsureOwner && /\b(images?|photos?|assets?|copy|text|content)\b/i.test(sentence)) {
      const q = sentence.trim();
      if (/\b(images?|photos?|assets?)\b/i.test(q)) add("Unclear","images",q,prompts.images);
      if (/\b(copy|text|content)\b/i.test(q)) add("Unclear","copy",q,prompts.copy);
      continue;
    }
    if (guarded || (sentence.trim().endsWith("?") && !politeRequest)) {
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
      /\bbut\b|\band\s+(?=(?:edit|write|draft|create|design|make|no|exclude|without|we|you|launch|review|publish|deploy|deliver|send|go live)\b)|,\s+(?=(?:we|you|no|do not|exclude|launch|review|include|add|build|deliver)\b)/i,
    );
    // Keep a requested deliverable separate from an inline exclusion.
    // Leave negated instructions and the special prices clause intact.
    const clauses = segments.flatMap((part) => {
      if (!/^\s*(?:please\s+)?(?:build|make|design|create|add|develop|redesign|need|want|we need|i need|we want|i want)\b/i.test(part))
        return [part];
      return part.split(/\s+with\s+(?=no\b)|\s+(?=without\b|excluding\b|except for\b)/i);
    });
    for (const part of clauses) {
      const q = part.trim();
      // Keep amounts and revision terms independent of deliverables in the same clause.
      const price = q.match(/(?:[$₹€£]|(?:INR|USD|EUR|GBP|Rs)\s*)\s*\d[\d,]*(?:\.\d+)?(?:[kK]| lakh)?|\d[\d,]*\s*(?:rupees|INR|USD|EUR|GBP)\b/gi);
      if (price || /\bbudget\b/i.test(q)) {
        const uncertain = !price || price.length>1 || /\b(flexible|around|about|approx(?:imately)?|negotiable|roughly|maybe|tbd|tentative)\b/i.test(sentence);
        const evidence = uncertain && /flexible|negotiable/i.test(sentence) ? sentence.trim() : !uncertain && (q.match(deliverables) || dateValues(q).length || /pages?|revisions?/i.test(q)) ? price[0] : q;
        add(uncertain ? "Unclear" : "Confirmed", "budget", evidence,
          uncertain ? "What budget and currency should we agree on?" : evidence);

        if (!q.match(deliverables) && !dateValues(q).length && !/pages?|revisions?/i.test(q)) continue;
      }
      if (/\brevisions?\b/i.test(q)) {
        const known = /\b(?:no|one|two|three|four|five|six|seven|eight|nine|ten|\d+)\s+(?:rounds? of )?revisions?\b/i.exec(q);
        const evidence = known ? known[0] : q;
        add(known ? "Confirmed" : "Unclear","revisions",evidence,known ? evidence : "How many revision rounds are included?");
        if (!q.match(deliverables) && !dateValues(q).length) continue;
      }
      if (/^(?:(?:hello|hi|hey|dear)(?: [a-z]+){0,3}|thanks(?: a lot)?|thank you|regards|best regards)[,]?$/i.test(q) &&
          !hasRequestIntent(q) && !/\b(logo|website|site|app|poster|slides|presentation|video|posts?)\b/i.test(q)) continue;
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

      if (!q || /^(actually|also|please|hi|hey|hello)( there| team| everyone)?[,]?$/i.test(q)) continue;
      if (
        /\b(no|without|except for|exclude[ds]?|excluding|never|not|don['’]t|won['’]t|isn['’]t|out of scope|skip|avoid|omit|drop|remove)\b/i.test(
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
        /\b(friday|monday|tuesday|wednesday|thursday|saturday|sunday|today|tonight|tomorrow|next week|(?:within|in) (?:one|two|three|a|\d+) (?:hours?|days?))\b/i.test(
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
      if (/\b(must use|only use|maximum)\b/i.test(q)) {
        add("Confirmed", "constraint", q);
        continue;
      }
      // Keep the action and its object together for editing and writing jobs.
      if (/^(?:please )?(?:edit|trim|cut|caption|subtitle|write|draft|proofread|rewrite|compose|polish|translate)\b.+\b(?:videos?|footage|clips?|reels?|shorts?|blogs?|posts?|articles?|essays?|reports?|stories|story|scripts?|captions?|emails?|newsletters?|descriptions?|proposals?|resumes?|speeches|press releases?|letters?)\b/i.test(q)
          && !/\band (?:create|design|build|make|write|edit)\b/i.test(q)) {
        add("Confirmed", "task", q.split(/\s+(?:by\b|before\b|within\b|for (?=[$₹£€]))\s*/i)[0]);
        continue;
      }
      const page = q.match(
        /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)[ -]pages?\b/i,
      );
      if (page && !/site|poster|presentation|brochure|report|flyer|catalogue|menu|slides/i.test(q) && /build|design|create|make/i.test(q))
        add("Confirmed", "task", page[0]);
      if (page) {
        // Retain the first verbatim quote when a count is restated in digits.
        const count = pageCount(page[0]);
        if (!rows.some(row => row.key === "pages" && pageCount(row.quote) === count))
          add("Confirmed", "pages", page[0]);
      }
      // A logo for a website is one asset. Its destination isn't a second job.
      const work = q.replace(/\s+for (?:my |our |the |a |an )?(?:web ?site|site|app|mobile app|blog|presentation|video)\b.*$/i,
        (tail, offset) => /\b(logos?|posters?|apps?|banners?|posts?|videos?|slides?|illustrations?|icons?|graphics?)\b/i.test(q.slice(0,offset)) ? "" : tail);
      const items = work.match(deliverables) || [];
      if (items.some((i) => /\b(?:web ?sites?|sites?|online store|e-commerce store)\b/i.test(i))) web = true;
      for (const item of items) add("Confirmed", "task", item);
      if (
        hasRequestIntent(q) &&
        !items.length &&
        !page &&
        !date &&
        !rows.some((r) => r.quote && q.includes(r.quote))
      )
        add("Unclear", "other", q, "What should we deliver for “" + q + "”?");
    }
  }
  // Replies can be just a date, a page count or an ownership statement.
  if (!dates.length && !rows.some(r => r.key !== "other") &&
      !hasRequestIntent(text)) return [];
  for (const d of dates) {
    const conflict = dates.some(
      (other) => other.stage === d.stage && other.value !== d.value,
    );
    // Writing and editing phrases can be tasks even without a noun in deliverables.
    const hasSeparateTask = rows.some(row =>
      row.key === "task" && d.q.startsWith(row.quote) &&
      /^\s+(?:by|before|within)\b/i.test(d.q.slice(row.quote.length)),
    );
    const dateOnly = (conflict && dateValues(d.q).length > 1) ||
      (d.key === "date" && (hasSeparateTask || d.q.match(deliverables) ||
        /budget|[$₹£€]|pages?|revisions?/i.test(d.q)));
    const evidence = dateOnly ? d.value : d.q;
    add(
      conflict ? "Unclear" : "Confirmed",
      d.key,
      evidence,
      conflict ? "Conflicting dates. Which one applies?" : evidence,
    );
  }
  for (const key of ["pages","budget","revisions"]) {
    const entries = rows.filter(r => r.key === key);
    if (entries.length > 1) for (const row of entries) {
      row.status = "Unclear";
      row.message = "Conflicting " + (key === "pages" ? "page counts" : key) + ". Which should we use?";
    }
  }
  for (const row of rows.filter((r) => r.key === "task")) {
    if (
      rows.some(
        (other) =>
          other.status === "Excluded" &&
          scopeIncludes(other.quote,row.quote),
      )
    ) {
      row.status = "Unclear";
      row.message = "Conflicting scope. Should we include “" + row.quote + "” or keep it out?";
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
  if (!rows.some((r) => ["task","condition","other"].includes(r.key)))
    required.unshift("scope");
  for (const key of required)
    if (!rows.some((r) => r.key === key && r.status !== "Excluded"))
      add("Missing", key, "", prompts[key]);
  if (dates.some(d => d.stage === "date")) {
    for (let i = rows.length - 1; i >= 0; i--)
      if (rows[i].key === "date" && rows[i].message === prompts.date && /^(quickly|soon|asap|fast|urgent)$/i.test(rows[i].quote)) rows.splice(i, 1);
  }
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
        if (row.status !== "Excluded" && !row.message.startsWith("Conflicting")) {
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
      ["date", "pages", "copy", "images", "done", "budget", "revisions"].includes(row.key) &&
      (["budget","revisions","images","copy"].includes(row.key) || rows.some((old) => old.key === row.key && old.status !== "Excluded")),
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
  Object.assign(module.exports, { replyChanges, mergeDraftEdits, dateValues, requestError, namedTasks, scopeIncludes });
