/**
 * QU MDX -> ContentBlock[] conversion engine (pure, dependency-free).
 *
 * Split out of import-qu-lessons.ts to keep each file within house line limits.
 * This module holds the stateless parsing + conversion logic; the orchestrator
 * (curriculum classification, course structure, Prisma apply, CLI) lives in
 * import-qu-lessons.ts and imports from here.
 *
 * Target format mirrors quasaracademy-dev course-viewer/types.ts ContentBlock.
 * Emitted HTML is intentionally minimal (p/ul/ol/li/strong/em/code/pre/a) — the
 * renderer sanitizes with DOMPurify, but we keep output clean at the source.
 *
 * RICH BLOCKS (reproduce the QU webpage lesson design via RichBlocks.tsx):
 *   <LessonHero>            -> "lesson-hero"  (crumbs/title/lede/meta grid).
 *   <StepGroup>/<Step>      -> "step-group"   (numbered timeline; num/title/outcome/body-html).
 *   <Vocab>                 -> "vocab"        (term/def hairline rows).
 *   <Recap>                 -> "recap"        (outcome checklist).
 *   <Cheatsheet>            -> "cheatsheet"   (command/description table).
 *   <Callout>               -> "callout";  code fences -> "code";  prose -> "text";  ## -> "heading".
 *
 * LOSSY DOWN-CONVERSIONS (target has no JSX runtime — bodies become data):
 *   <Quiz>     -> text block labelled "Check yourself" (prompt + options; not interactive).
 *   <Sandbox>  -> code block (the `initial` Lua only; in-browser RUN affordance dropped).
 *   <TechLinks>/<TechLink> -> text block listing referenced tool ids (live registry absent).
 *   <Checkpoint>/<LevelUp>/<Explain> reveal/collapse UI -> flattened to callout/text.
 */

export type BlockType =
  | "video"
  | "text"
  | "image"
  | "code"
  | "file"
  | "transcript"
  | "callout"
  | "divider"
  | "heading"
  // Rich read-only blocks that reproduce the QU webpage lesson design. These
  // mirror the course-viewer types.ts union; blocksJson is plain text, so they
  // carry no DB enum. Their `data` shapes are documented at each emitter below.
  | "lesson-hero"
  | "step-group"
  | "vocab"
  | "recap"
  | "cheatsheet";
export type CalloutStyle = "info" | "warning" | "success" | "sop" | "tip" | "summary";

export interface ContentBlock {
  id: string;
  type: BlockType;
  data: Record<string, unknown>;
}

export interface ParseResult {
  blocks: ContentBlock[];
  componentCounts: Record<string, number>;
  unmapped: string[];
}

// ─── Markdown -> minimal sanitized-safe HTML ─────────────────────────────────

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Inline markdown: `code`, **bold**, *italic*, [text](url). Escapes first. */
function renderInline(text: string): string {
  // Protect inline code with a markdown-inert sentinel so escape/link/bold/italic
  // passes never touch its contents, and original adjacency (e.g. `Foo.exe`.) is
  // preserved exactly. The sentinel is a private-use char unlikely in prose.
  const SENT = "\uE000";
  const codes: string[] = [];
  let out = text.replace(/`([^`]+)`/g, (_m, c: string) => {
    codes.push(`<code>${escapeHtml(c)}</code>`);
    return `${SENT}${codes.length - 1}${SENT}`;
  });
  out = escapeHtml(out);
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, label: string, href: string) => {
    const safe = /^https?:\/\//.test(href) ? href : "#";
    return `<a href="${safe}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  });
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>");
  return out.replace(new RegExp(`${SENT}(\\d+)${SENT}`, "g"), (_m, i: string) => codes[Number(i)]);
}

/** Block markdown (paragraphs + `-`/`*` and numbered lists) -> HTML string. */
function markdownToHtml(md: string): string {
  const lines = md.replace(/\r/g, "").split("\n");
  const html: string[] = [];
  let para: string[] = [];
  let list: string[] | null = null;
  let listTag: "ul" | "ol" = "ul";

  const flushPara = (): void => {
    if (para.length) {
      html.push(`<p>${renderInline(para.join(" ").trim())}</p>`);
      para = [];
    }
  };
  const flushList = (): void => {
    if (list) {
      html.push(`<${listTag}>${list.join("")}</${listTag}>`);
      list = null;
    }
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (line === "") {
      flushPara();
      flushList();
      continue;
    }
    const ul = /^[-*]\s+(.*)$/.exec(line);
    const ol = /^\d+\.\s+(.*)$/.exec(line);
    if (ul) {
      flushPara();
      if (!list || listTag !== "ul") {
        flushList();
        listTag = "ul";
        list = [];
      }
      list.push(`<li>${renderInline(ul[1])}</li>`);
    } else if (ol) {
      flushPara();
      if (!list || listTag !== "ol") {
        flushList();
        listTag = "ol";
        list = [];
      }
      list.push(`<li>${renderInline(ol[1])}</li>`);
    } else {
      flushList();
      para.push(line);
    }
  }
  flushPara();
  flushList();
  return html.join("");
}

/**
 * Block markdown WITH fenced code support -> HTML. Used for rich-block bodies
 * (e.g. Step bodies) that interleave prose, lists, and ```fences```. Fences
 * become <pre><code> (sanitizer-allowed; the renderer styles pre/code), prose
 * runs through markdownToHtml. Inline `code` inside prose is handled there.
 */
function markdownToHtmlWithFences(md: string): string {
  const fenceRe = /```([a-zA-Z0-9]*)\n([\s\S]*?)```/g;
  const out: string[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = fenceRe.exec(md)) !== null) {
    const before = markdownToHtml(md.slice(last, m.index));
    if (before) out.push(before);
    const code = m[2].replace(/\n$/, "");
    out.push(`<pre><code>${escapeHtml(code)}</code></pre>`);
    last = m.index + m[0].length;
  }
  const tail = markdownToHtml(md.slice(last));
  if (tail) out.push(tail);
  return out.join("");
}

// ─── JSX prop extraction helpers ─────────────────────────────────────────────

/** Pull a string attribute value: foo="bar". */
function attr(tag: string, name: string): string | undefined {
  const m = new RegExp(`${name}="((?:[^"\\\\]|\\\\.)*)"`).exec(tag);
  return m ? m[1].replace(/\\"/g, '"') : undefined;
}

/** Extract the raw text inside a balanced bracketed prop: name={ ... }. */
function arrayProp(block: string, name: string): string | undefined {
  const start = block.indexOf(`${name}={`);
  if (start === -1) return undefined;
  let i = block.indexOf("{", start);
  let depth = 0;
  const from = i;
  for (; i < block.length; i++) {
    const ch = block[i];
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return block.slice(from + 1, i);
    }
  }
  return undefined;
}

/** Parse a list of plain string items: ["a", "b", ...]. */
function parseStringList(raw: string | undefined): string[] {
  if (!raw) return [];
  const out: string[] = [];
  const re = /"((?:[^"\\]|\\.)*)"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw)) !== null) out.push(m[1].replace(/\\"/g, '"'));
  return out;
}

/** Parse objects with two named string fields (e.g. label/value, symptom/fix). */
function parsePairList(
  raw: string | undefined,
  a: string,
  b: string,
): Array<{ a: string; b: string }> {
  if (!raw) return [];
  const out: Array<{ a: string; b: string }> = [];
  const objRe = /\{([^{}]*)\}/g;
  let m: RegExpExecArray | null;
  while ((m = objRe.exec(raw)) !== null) {
    const body = m[1];
    const av = new RegExp(`${a}:\\s*"((?:[^"\\\\]|\\\\.)*)"`).exec(body);
    const bv = new RegExp(`${b}:\\s*"((?:[^"\\\\]|\\\\.)*)"`).exec(body);
    if (av) out.push({ a: av[1].replace(/\\"/g, '"'), b: bv ? bv[1].replace(/\\"/g, '"') : "" });
  }
  return out;
}

function calloutVariantToStyle(variant: string | undefined): CalloutStyle {
  switch ((variant ?? "").toLowerCase()) {
    case "tip":
      return "tip";
    case "warn":
    case "warning":
    case "danger":
      return "warning";
    case "success":
      return "success";
    case "sop":
      return "sop";
    case "summary":
      return "summary";
    default:
      return "info"; // note / info / fivem / unknown
  }
}

function normalizeLang(lang: string): string {
  const l = lang.toLowerCase();
  if (l === "" || l === "text" || l === "txt" || l === "plaintext") return "text";
  if (l === "sh" || l === "shell") return "bash";
  if (["lua", "sql", "json", "bash"].includes(l)) return l;
  return l;
}

// ─── Tokenizer: split top-level markdown vs JSX components ────────────────────

const SELF_CLOSING_TAGS = new Set([
  "Prereq", "FailureList", "Recap", "Refs", "Cheatsheet", "Vocab", "TechLinks", "TechLink", "Sandbox", "LinkCard",
]);
const COMPONENT_TAGS = [
  "LessonHero", "Prereq", "Callout", "StepGroup", "ExpectedOutput", "FailureList", "Recap",
  "Exercise", "Refs", "Sandbox", "Cheatsheet", "Checkpoint", "Quiz", "Vocab", "LevelUp",
  "Explain", "Chip", "TechLinks", "TechLink", "LinkCard", "LinkCardGrid",
];

type Token = { kind: "md"; text: string } | { kind: "jsx"; tag: string; text: string };

function tokenize(src: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  let mdStart = 0;
  while (i < src.length) {
    if (src[i] === "<") {
      const tagMatch = /^<([A-Z][A-Za-z0-9]*)/.exec(src.slice(i, i + 40));
      if (tagMatch && COMPONENT_TAGS.includes(tagMatch[1])) {
        const tag = tagMatch[1];
        if (mdStart < i) tokens.push({ kind: "md", text: src.slice(mdStart, i) });
        const end = findComponentEnd(src, i, tag);
        tokens.push({ kind: "jsx", tag, text: src.slice(i, end) });
        i = end;
        mdStart = i;
        continue;
      }
    }
    i++;
  }
  if (mdStart < src.length) tokens.push({ kind: "md", text: src.slice(mdStart) });
  return tokens;
}

/** Find the index just past a component starting at `start`. */
function findComponentEnd(src: string, start: number, tag: string): number {
  let i = start;
  let brace = 0;
  for (; i < src.length; i++) {
    const ch = src[i];
    if (ch === "{") brace++;
    else if (ch === "}") brace--;
    else if (ch === ">" && brace === 0) {
      const selfClose = src[i - 1] === "/";
      i++;
      if (selfClose || SELF_CLOSING_TAGS.has(tag)) return i;
      break;
    }
  }
  const open = new RegExp(`<${tag}[\\s>]`, "g");
  const close = new RegExp(`</${tag}>`, "g");
  let depth = 1;
  let cursor = i;
  while (depth > 0 && cursor < src.length) {
    close.lastIndex = cursor;
    const c = close.exec(src);
    if (!c) return src.length;
    open.lastIndex = cursor;
    let nestedBefore = 0;
    let o: RegExpExecArray | null;
    while ((o = open.exec(src)) !== null && o.index < c.index) nestedBefore++;
    depth += nestedBefore - 1;
    cursor = c.index + c[0].length;
  }
  return cursor;
}

/**
 * Index just past the opening tag's `>`, respecting {...} nesting so a `>` inside
 * a prop value (e.g. meta={[{ value: "a -> b" }]}) is not mistaken for the end.
 */
function openTagEnd(block: string): number {
  let brace = 0;
  for (let i = 0; i < block.length; i++) {
    const ch = block[i];
    if (ch === "{") brace++;
    else if (ch === "}") brace--;
    else if (ch === ">" && brace === 0) return i + 1;
  }
  return block.indexOf(">") + 1;
}

/** The opening tag substring, `<Tag ...>`, with prop braces handled correctly. */
function openTag(block: string): string {
  return block.slice(0, openTagEnd(block));
}

/** Return inner children (between the opening tag and the closing `</tag>`). */
function innerOf(block: string, tag: string): string {
  const gt = openTagEnd(block);
  const closeIdx = block.lastIndexOf(`</${tag}>`);
  if (gt <= 0 || closeIdx === -1 || closeIdx < gt) return "";
  return block.slice(gt, closeIdx);
}

// ─── Markdown chunk -> heading/text/code blocks ──────────────────────────────

/** Split prose into ##/### heading segments and text segments. */
function splitHeadings(
  md: string,
): Array<{ type: "heading"; text: string; level: number } | { type: "text"; text: string }> {
  const lines = md.split("\n");
  const segs: Array<{ type: "heading"; text: string; level: number } | { type: "text"; text: string }> = [];
  let buf: string[] = [];
  const flush = (): void => {
    const t = buf.join("\n").trim();
    if (t) segs.push({ type: "text", text: t });
    buf = [];
  };
  for (const line of lines) {
    const h = /^(#{2,4})\s+(.*)$/.exec(line.trim());
    if (h) {
      flush();
      segs.push({ type: "heading", text: h[2].trim(), level: h[1].length });
    } else {
      buf.push(line);
    }
  }
  flush();
  return segs;
}

/** Extract fenced code + interleaved prose from a chunk, in order, as blocks. */
function blocksFromMarkdown(md: string, idFor: () => string): ContentBlock[] {
  const out: ContentBlock[] = [];
  const fenceRe = /```([a-zA-Z0-9]*)\n([\s\S]*?)```/g;
  let last = 0;
  let m: RegExpExecArray | null;
  const pushProse = (text: string): void => {
    const trimmed = text.trim();
    if (!trimmed) return;
    for (const seg of splitHeadings(trimmed)) {
      if (seg.type === "heading") {
        out.push({ id: idFor(), type: "heading", data: { text: seg.text, level: seg.level } });
      } else {
        const html = markdownToHtml(seg.text);
        if (html) out.push({ id: idFor(), type: "text", data: { content: html } });
      }
    }
  };
  while ((m = fenceRe.exec(md)) !== null) {
    pushProse(md.slice(last, m.index));
    out.push({ id: idFor(), type: "code", data: { language: normalizeLang(m[1]), code: m[2].replace(/\n$/, "") } });
    last = m.index + m[0].length;
  }
  pushProse(md.slice(last));
  return out;
}

function calloutBlock(
  id: string,
  style: CalloutStyle,
  title: string | undefined,
  contentHtml: string,
): ContentBlock {
  return { id, type: "callout", data: { style, title: title ?? "", content: contentHtml } };
}

function techIdsBlock(block: string, idFor: () => string, label: string): ContentBlock | null {
  const ids = parseStringList(arrayProp(block, "ids"));
  const single = attr(block, "id");
  const all = single ? [single, ...ids] : ids;
  if (!all.length) return null;
  const li = all.map((id) => `<li><code>${escapeHtml(id)}</code></li>`).join("");
  return { id: idFor(), type: "text", data: { content: `<p><strong>${label}</strong></p><ul>${li}</ul>` } };
}

// ─── StepGroup ───────────────────────────────────────────────────────────────

interface StepData {
  num: number | string;
  title?: string;
  outcome?: string;
  body: string;
}

/**
 * Render a Step's inner body to HTML: prose + fenced code, with nested
 * <ExpectedOutput> wrapped as a labelled "Expected output" block and
 * <TechLinks>/<TechLink> flattened to a tools list (no live registry).
 */
function stepBodyHtml(body: string): string {
  const out: string[] = [];
  const nestedRe = /<(ExpectedOutput|TechLinks|TechLink)\b[\s\S]*?(?:\/>|<\/\1>)/g;
  let last = 0;
  let n: RegExpExecArray | null;
  while ((n = nestedRe.exec(body)) !== null) {
    const before = markdownToHtmlWithFences(body.slice(last, n.index));
    if (before) out.push(before);
    if (n[1] === "ExpectedOutput") {
      const inner = innerOf(n[0], "ExpectedOutput").trim();
      out.push(
        `<p><strong>Expected output</strong></p><pre><code>${escapeHtml(inner)}</code></pre>`,
      );
    } else {
      const ids = parseStringList(arrayProp(n[0], "ids"));
      const single = attr(n[0], "id");
      const all = single ? [single, ...ids] : ids;
      if (all.length) {
        const li = all.map((id) => `<li><code>${escapeHtml(id)}</code></li>`).join("");
        out.push(`<p><strong>Tools:</strong></p><ul>${li}</ul>`);
      }
    }
    last = n.index + n[0].length;
  }
  const tail = markdownToHtmlWithFences(body.slice(last));
  if (tail) out.push(tail);
  return out.join("");
}

/**
 * <StepGroup><Step num title outcome>body</Step>...</StepGroup> ->
 * ONE `step-group` block carrying the steps array (num/title/outcome/body-html).
 * data: { steps: { num, title?, outcome?, body }[] } — see types.ts StepGroupData.
 */
function convertStepGroup(block: string, idFor: () => string): ContentBlock[] {
  const inner = innerOf(block, "StepGroup");
  const steps: StepData[] = [];
  const stepRe = /<Step\b([^>]*)>([\s\S]*?)<\/Step>/g;
  let m: RegExpExecArray | null;
  while ((m = stepRe.exec(inner)) !== null) {
    const open = `<Step ${m[1]}>`;
    const num = attr(open, "num") ?? `${steps.length + 1}`;
    const title = attr(open, "title");
    const outcome = attr(open, "outcome");
    const body = stepBodyHtml(m[2]);
    steps.push({
      num,
      ...(title ? { title } : {}),
      ...(outcome ? { outcome } : {}),
      body,
    });
  }
  if (steps.length === 0) return [];
  return [{ id: idFor(), type: "step-group", data: { steps } }];
}

// ─── Top-level lesson conversion ─────────────────────────────────────────────

/** Convert one MDX file to ContentBlock[] + per-component counts + unmapped tags. */
export function convertLesson(slug: string, src: string, fallbackTitle: string): ParseResult {
  const tokens = tokenize(src);
  const blocks: ContentBlock[] = [];
  const counts: Record<string, number> = {};
  const unmapped: string[] = [];
  let idx = 0;
  const idFor = (): string => `${slug}-${idx++}`;
  const bump = (tag: string): void => {
    counts[tag] = (counts[tag] ?? 0) + 1;
  };

  for (const tok of tokens) {
    if (tok.kind === "md") {
      blocks.push(...blocksFromMarkdown(tok.text, idFor));
      continue;
    }
    bump(tok.tag);
    const block = tok.text;
    const open = openTag(block);
    switch (tok.tag) {
      case "LessonHero": {
        // -> ONE lesson-hero block: crumbs eyebrow + title + lede(html) + meta grid.
        // data: { crumbs?, title, lede?, meta?: {label,value}[] } — types.ts LessonHeroData.
        const title = attr(open, "title") ?? fallbackTitle;
        const crumbs = attr(open, "crumbs");
        const lede = markdownToHtml(innerOf(block, "LessonHero").trim());
        const meta = parsePairList(arrayProp(block, "meta"), "label", "value").map((p) => ({
          label: p.a,
          value: p.b,
        }));
        blocks.push({
          id: idFor(),
          type: "lesson-hero",
          data: {
            ...(crumbs ? { crumbs } : {}),
            title,
            ...(lede ? { lede } : {}),
            ...(meta.length ? { meta } : {}),
          },
        });
        break;
      }
      case "Prereq": {
        const items = parseStringList(arrayProp(block, "items"));
        const li = items.map((it) => `<li>${renderInline(it)}</li>`).join("");
        blocks.push(calloutBlock(idFor(), "sop", "Before you start", `<ul>${li}</ul>`));
        break;
      }
      case "Callout": {
        const style = calloutVariantToStyle(attr(open, "variant"));
        const title = attr(open, "title");
        blocks.push(calloutBlock(idFor(), style, title, markdownToHtml(innerOf(block, "Callout").trim())));
        break;
      }
      case "StepGroup":
        blocks.push(...convertStepGroup(block, idFor));
        break;
      case "ExpectedOutput":
        blocks.push(calloutBlock(idFor(), "success", "Expected output", markdownToHtml(innerOf(block, "ExpectedOutput").trim())));
        break;
      case "FailureList": {
        const items = parsePairList(arrayProp(block, "items"), "symptom", "fix");
        const li = items.map((p) => `<li><strong>${renderInline(p.a)}</strong> — ${renderInline(p.b)}</li>`).join("");
        blocks.push(calloutBlock(idFor(), "warning", "Common mistakes", `<ul>${li}</ul>`));
        break;
      }
      case "Recap": {
        // -> recap block. data: { items: string[] } — types.ts RecapData.
        const items = parseStringList(arrayProp(block, "items"));
        if (items.length) blocks.push({ id: idFor(), type: "recap", data: { items } });
        break;
      }
      case "Exercise": {
        const title = attr(open, "title") ?? "Try it yourself";
        blocks.push(calloutBlock(idFor(), "tip", title, markdownToHtml(innerOf(block, "Exercise").trim())));
        break;
      }
      case "Refs": {
        const items = parsePairList(arrayProp(block, "items"), "label", "href");
        const li = items
          .map((p) => `<li><a href="${/^https?:\/\//.test(p.b) ? p.b : "#"}" target="_blank" rel="noopener noreferrer">${renderInline(p.a)}</a></li>`)
          .join("");
        blocks.push({ id: idFor(), type: "text", data: { content: `<p><strong>References</strong></p><ul>${li}</ul>` } });
        break;
      }
      case "Sandbox": {
        const code = arrayProp(block, "initial") ?? attr(block, "initial") ?? "";
        const clean = code.replace(/^`/, "").replace(/`$/, "").trim();
        blocks.push({ id: idFor(), type: "code", data: { language: "lua", code: clean, filename: "try-it.lua" } });
        break;
      }
      case "Cheatsheet": {
        // -> cheatsheet block. data: { title?, rows: {cmd,desc}[] } — types.ts CheatsheetData.
        const title = attr(open, "title");
        const rows = parsePairList(arrayProp(block, "rows"), "cmd", "desc").map((p) => ({
          cmd: p.a,
          desc: renderInline(p.b),
        }));
        if (rows.length) {
          blocks.push({
            id: idFor(),
            type: "cheatsheet",
            data: { ...(title ? { title } : {}), rows },
          });
        }
        break;
      }
      case "Checkpoint": {
        const q = attr(open, "question") ?? "Checkpoint";
        blocks.push(calloutBlock(idFor(), "info", `Checkpoint: ${q}`, markdownToHtml(innerOf(block, "Checkpoint").trim())));
        break;
      }
      case "Quiz": {
        const q = attr(open, "question") ?? "Check yourself";
        const opts = parsePairList(arrayProp(block, "options"), "label", "correct").map((p) => p.a);
        const li = opts.map((o) => `<li>${renderInline(o)}</li>`).join("");
        const expl = markdownToHtml(innerOf(block, "Quiz").trim());
        blocks.push({ id: idFor(), type: "text", data: { content: `<p><strong>Check yourself:</strong> ${renderInline(q)}</p><ul>${li}</ul>${expl}` } });
        break;
      }
      case "Vocab": {
        // -> vocab block. data: { terms: {term,def}[] } — types.ts VocabData.
        const terms = parsePairList(arrayProp(block, "items"), "term", "def").map((p) => ({
          term: p.a,
          def: renderInline(p.b),
        }));
        if (terms.length) blocks.push({ id: idFor(), type: "vocab", data: { terms } });
        break;
      }
      case "LevelUp": {
        const title = attr(open, "title") ?? "Level up";
        blocks.push(calloutBlock(idFor(), "tip", title, markdownToHtml(innerOf(block, "LevelUp").trim())));
        break;
      }
      case "Explain": {
        const html = markdownToHtml(innerOf(block, "Explain").trim());
        if (html) blocks.push({ id: idFor(), type: "text", data: { content: html } });
        break;
      }
      case "LinkCardGrid":
        blocks.push(...convertLesson(slug, innerOf(block, "LinkCardGrid"), fallbackTitle).blocks);
        break;
      case "LinkCard": {
        const t = attr(block, "title") ?? "";
        const href = attr(block, "href") ?? "#";
        const desc = attr(block, "desc") ?? "";
        const safe = /^https?:\/\//.test(href) ? href : "#";
        blocks.push({ id: idFor(), type: "text", data: { content: `<p><a href="${safe}" target="_blank" rel="noopener noreferrer"><strong>${renderInline(t)}</strong></a>${desc ? ` — ${renderInline(desc)}` : ""}</p>` } });
        break;
      }
      case "Chip":
        blocks.push({ id: idFor(), type: "text", data: { content: `<p><code>${escapeHtml(innerOf(block, "Chip").trim())}</code></p>` } });
        break;
      case "TechLinks":
      case "TechLink": {
        const t = techIdsBlock(block, idFor, "Recommended tools and references:");
        if (t) blocks.push(t);
        break;
      }
      default:
        unmapped.push(tok.tag);
    }
  }
  return { blocks, componentCounts: counts, unmapped };
}

