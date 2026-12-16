#!/usr/bin/env node
/**
 * Build the crm-saas documentation set.
 *
 *   node tools/build-docs.mjs                 extract diagrams, build HTML, build PDF
 *   node tools/build-docs.mjs --html-only     skip the PDF step
 *   node tools/build-docs.mjs --diagrams-only only write diagrams/*.mmd
 *
 * The Markdown files are the source of truth. This script:
 *   1. extracts every ```mermaid block into diagrams/<nn>-<slug>.mmd
 *   2. renders all documents into one self-contained HTML page with a sidebar
 *      table of contents and Mermaid inlined (works offline, no CDN)
 *   3. prints that page to PDF using the Chrome already installed on this
 *      machine via puppeteer-core (no Chromium download)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const buildDir = path.join(root, "build");
const diagramsDir = path.join(root, "diagrams");

const DOCS = [
  "README.md",
  "01-system-flow.md",
  "02-modules-and-features.md",
  "03-roles-and-permissions.md",
  "04-role-flows.md",
  "05-gap-analysis.md",
  "06-reference-maps.md",
];

const args = new Set(process.argv.slice(2));
const htmlOnly = args.has("--html-only");
const diagramsOnly = args.has("--diagrams-only");

const log = (...a) => console.log("[docs]", ...a);

function slugify(text) {
  return text
    .toLowerCase()
    .replace(/[`*_]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/** Slug for a diagram filename: drop a leading section number from the heading. */
function diagramSlug(heading) {
  return slugify(heading.replace(/^\s*\d+[.)]?\s+/, ""));
}

/* ------------------------------------------------------------------ *
 * 1 · Extract Mermaid diagrams
 * ------------------------------------------------------------------ */

function extractDiagrams() {
  fs.rmSync(diagramsDir, { recursive: true, force: true });
  fs.mkdirSync(diagramsDir, { recursive: true });

  const index = [];
  let n = 0;

  for (const file of DOCS) {
    const abs = path.join(root, file);
    if (!fs.existsSync(abs)) continue;
    const lines = fs.readFileSync(abs, "utf8").split(/\r?\n/);

    let heading = path.basename(file, ".md");
    let inBlock = false;
    let block = [];
    let blockHeading = heading;

    for (const line of lines) {
      const h = line.match(/^#{1,3}\s+(.*)$/);
      if (h && !inBlock) heading = h[1].trim();

      if (!inBlock && /^```mermaid\s*$/.test(line)) {
        inBlock = true;
        block = [];
        blockHeading = heading;
        continue;
      }
      if (inBlock && /^```\s*$/.test(line)) {
        inBlock = false;
        n += 1;
        const name = `${String(n).padStart(2, "0")}-${diagramSlug(blockHeading) || "diagram"}.mmd`;
        fs.writeFileSync(
          path.join(diagramsDir, name),
          `%% ${blockHeading}\n%% Source: project-documentation/${file}\n\n${block.join("\n")}\n`,
        );
        index.push({ name, heading: blockHeading, file });
        continue;
      }
      if (inBlock) block.push(line);
    }
  }

  const readme = [
    "# Diagram sources",
    "",
    "Standalone Mermaid sources, extracted from the Markdown documents by",
    "`npm run docs:diagrams`. Paste any of these into <https://mermaid.live>, draw.io or a slide",
    "deck. **Edit the Markdown, not these files** — they are regenerated on every build.",
    "",
    "| File | Diagram | From |",
    "|---|---|---|",
    ...index.map((d) => `| \`${d.name}\` | ${d.heading} | \`${d.file}\` |`),
    "",
  ].join("\n");
  fs.writeFileSync(path.join(diagramsDir, "README.md"), readme);

  log(`extracted ${n} diagrams -> diagrams/`);
  return index;
}

/* ------------------------------------------------------------------ *
 * 2 · Render the single HTML page
 * ------------------------------------------------------------------ */

async function buildHtml() {
  const { marked } = await import("marked");

  // Keep mermaid blocks out of the highlighter and emit them as <pre class="mermaid">.
  marked.use({
    renderer: {
      code({ text, lang }) {
        if (lang === "mermaid") {
          return `<pre class="mermaid">${text
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")}</pre>`;
        }
        const escaped = text
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;");
        return `<pre><code>${escaped}</code></pre>`;
      },
    },
  });

  const sections = [];
  let body = "";

  for (const file of DOCS) {
    const abs = path.join(root, file);
    if (!fs.existsSync(abs)) {
      log(`skipped missing ${file}`);
      continue;
    }
    let md = fs.readFileSync(abs, "utf8");

    // Rewrite inter-document links to in-page anchors.
    for (const other of DOCS) {
      const anchor = `#doc-${slugify(path.basename(other, ".md"))}`;
      md = md.split(`](${other})`).join(`](${anchor})`);
      md = md.replace(new RegExp(`\\]\\(${other.replace(/\./g, "\\.")}#`, "g"), "](#");
    }

    const id = `doc-${slugify(path.basename(file, ".md"))}`;
    const titleMatch = md.match(/^#\s+(.*)$/m);
    const title = titleMatch ? titleMatch[1].trim() : file;

    const subheads = [...md.matchAll(/^##\s+(.*)$/gm)]
      .map((m) => m[1].trim())
      .filter((t) => !/^contents$/i.test(t));

    sections.push({ id, title, subheads });
    body += `<section id="${id}" class="doc">\n${marked.parse(md)}\n</section>\n`;
  }

  // Inline mermaid so the page needs no network.
  let mermaidSrc = "";
  const mermaidCandidates = [
    path.join(root, "node_modules", "mermaid", "dist", "mermaid.min.js"),
    path.join(root, "node_modules", "mermaid", "dist", "mermaid.js"),
  ];
  for (const candidate of mermaidCandidates) {
    if (fs.existsSync(candidate)) {
      mermaidSrc = fs.readFileSync(candidate, "utf8");
      break;
    }
  }
  if (!mermaidSrc) {
    throw new Error(
      "mermaid dist not found. Run `npm install` inside project-documentation first.",
    );
  }

  const toc = sections
    .map((s) => {
      const subs = s.subheads
        .map((t) => `<a class="sub" href="#${slugify(t)}">${t}</a>`)
        .join("\n");
      return `<div class="toc-group"><a class="top" href="#${s.id}">${s.title}</a>${subs ? `<div class="subs">${subs}</div>` : ""}</div>`;
    })
    .join("\n");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>CRM SaaS — Project Documentation</title>
<style>
  :root {
    --ink: #11181c; --muted: #5b6770; --line: #e3e8ec; --bg: #ffffff;
    --soft: #f6f8fa; --accent: #0b6bcb; --accent-soft: #eaf2fb;
  }
  * { box-sizing: border-box; }
  html { scroll-behavior: smooth; }
  body {
    margin: 0; background: var(--bg); color: var(--ink);
    font: 16px/1.65 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  #layout { display: grid; grid-template-columns: 300px minmax(0, 1fr); }
  nav {
    position: sticky; top: 0; height: 100vh; overflow-y: auto;
    border-right: 1px solid var(--line); background: var(--soft); padding: 28px 20px 60px;
  }
  nav h1 { font-size: 15px; letter-spacing: .02em; margin: 0 0 4px; }
  nav .tag { font-size: 12px; color: var(--muted); margin-bottom: 22px; }
  .toc-group { margin-bottom: 18px; }
  nav a { display: block; text-decoration: none; color: var(--ink); }
  nav a.top { font-weight: 600; font-size: 14px; padding: 5px 0; }
  nav a.top:hover { color: var(--accent); }
  nav .subs { border-left: 2px solid var(--line); margin: 4px 0 0 2px; padding-left: 10px; }
  nav a.sub { font-size: 13px; color: var(--muted); padding: 3px 0; }
  nav a.sub:hover { color: var(--accent); }
  main { padding: 48px 56px 120px; max-width: 1080px; }
  section.doc { padding-bottom: 32px; }
  section.doc + section.doc { border-top: 1px solid var(--line); padding-top: 48px; }
  h1 { font-size: 30px; line-height: 1.25; margin: 0 0 20px; letter-spacing: -.01em; }
  h2 { font-size: 22px; margin: 40px 0 14px; padding-bottom: 6px; border-bottom: 1px solid var(--line); }
  h3 { font-size: 17px; margin: 28px 0 10px; }
  h4 { font-size: 15px; margin: 20px 0 8px; color: var(--muted); }
  p { margin: 0 0 14px; }
  a { color: var(--accent); }
  ul, ol { margin: 0 0 14px; padding-left: 22px; }
  li { margin: 3px 0; }
  code {
    background: var(--soft); border: 1px solid var(--line); border-radius: 4px;
    padding: 1px 5px; font-size: 13px;
    font-family: "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace;
  }
  pre {
    background: var(--soft); border: 1px solid var(--line); border-radius: 8px;
    padding: 14px 16px; overflow-x: auto; font-size: 13px; line-height: 1.5;
  }
  pre code { background: none; border: 0; padding: 0; }
  blockquote {
    margin: 16px 0; padding: 10px 18px; border-left: 4px solid var(--accent);
    background: var(--accent-soft); border-radius: 0 6px 6px 0;
  }
  blockquote p:last-child { margin-bottom: 0; }
  table { border-collapse: collapse; width: 100%; margin: 14px 0 20px; font-size: 14px; }
  th, td { border: 1px solid var(--line); padding: 7px 10px; text-align: left; vertical-align: top; }
  th { background: var(--soft); font-weight: 600; }
  tbody tr:nth-child(even) { background: #fbfcfd; }
  hr { border: 0; border-top: 1px solid var(--line); margin: 36px 0; }
  pre.mermaid {
    background: #fff; border: 1px solid var(--line); border-radius: 10px;
    padding: 20px; text-align: center; overflow-x: auto;
  }
  pre.mermaid svg { max-width: 100%; height: auto; }

  @media print {
    #layout { display: block; }
    nav { display: none; }
    main { padding: 0; max-width: none; }
    body { font-size: 11pt; }
    h1 { font-size: 20pt; }
    h2 { font-size: 15pt; }
    h3 { font-size: 12.5pt; }
    section.doc { page-break-before: always; }
    section.doc:first-child { page-break-before: avoid; }
    h2, h3 { page-break-after: avoid; }
    /* Long tables must be allowed to split, or Chrome leaves blank pages. */
    pre, pre.mermaid, blockquote { page-break-inside: avoid; }
    tr, li { page-break-inside: avoid; }
    thead { display: table-header-group; }
    a { color: var(--ink); text-decoration: none; }
    /* Nothing may be clipped on paper: wrap instead of scrolling. */
    pre, pre code { white-space: pre-wrap; word-break: break-word; overflow: visible; }
    pre.mermaid { overflow: visible; }
    table { table-layout: fixed; font-size: 9pt; }
    td, th { word-break: break-word; overflow-wrap: anywhere; }
    code { word-break: break-word; }
  }
</style>
</head>
<body>
<div id="layout">
  <nav>
    <h1>CRM SaaS</h1>
    <div class="tag">Project Documentation</div>
    ${toc}
  </nav>
  <main>${body}</main>
</div>
<script>${mermaidSrc}</script>
<script>
  mermaid.initialize({
    startOnLoad: false,
    theme: "base",
    securityLevel: "loose",
    maxTextSize: 200000,
    flowchart: { useMaxWidth: true, htmlLabels: true, curve: "basis" },
    sequence: { useMaxWidth: true, wrap: true },
    themeVariables: {
      fontFamily: '-apple-system, "Segoe UI", Roboto, Arial, sans-serif',
      fontSize: "14px",
      primaryColor: "#eaf2fb",
      primaryBorderColor: "#0b6bcb",
      primaryTextColor: "#11181c",
      lineColor: "#5b6770",
      secondaryColor: "#f6f8fa",
      tertiaryColor: "#ffffff"
    }
  });
  (async () => {
    try {
      await mermaid.run({ querySelector: "pre.mermaid" });
    } catch (error) {
      console.error("mermaid render failed", error);
    }
    const blocks = [...document.querySelectorAll("pre.mermaid")];
    window.__diagramsTotal = blocks.length;
    window.__diagramsFailed = blocks.filter(
      (b) => !b.querySelector("svg") || b.querySelector("svg .error-icon, svg .error-text")
    ).length;
    window.__docsReady = true;
    document.body.setAttribute("data-docs-ready", "1");
  })();
</script>
</body>
</html>
`;

  fs.mkdirSync(buildDir, { recursive: true });
  const outFile = path.join(buildDir, "crm-saas-documentation.html");
  fs.writeFileSync(outFile, html);
  const diagramCount = (body.match(/class="mermaid"/g) || []).length;
  log(
    `wrote build/crm-saas-documentation.html — ${sections.length} documents, ${diagramCount} diagrams, ${(html.length / 1024 / 1024).toFixed(1)} MB`,
  );
  return outFile;
}

/* ------------------------------------------------------------------ *
 * 3 · Print to PDF with the installed Chrome
 * ------------------------------------------------------------------ */

function findChrome() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }
  const candidates = [
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    `${process.env.LOCALAPPDATA ?? ""}/Google/Chrome/Application/chrome.exe`,
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ];
  for (const c of candidates) {
    if (c && fs.existsSync(c)) return c;
  }
  return null;
}

async function buildPdf(htmlFile) {
  const chrome = findChrome();
  if (!chrome) {
    log("no Chrome found — skipping the PDF. Set CHROME_PATH and run again.");
    return null;
  }
  log(`using browser: ${chrome}`);

  const puppeteer = (await import("puppeteer-core")).default;
  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--allow-file-access-from-files"],
  });

  try {
    const page = await browser.newPage();
    page.on("console", (m) => {
      if (m.type() === "error") log("page error:", m.text());
    });

    await page.goto(`file:///${htmlFile.replace(/\\/g, "/")}`, {
      waitUntil: "load",
      timeout: 120_000,
    });

    await page.waitForFunction("window.__docsReady === true", { timeout: 180_000 });

    const stats = await page.evaluate(() => ({
      total: window.__diagramsTotal,
      failed: window.__diagramsFailed,
    }));
    if (stats.failed > 0) {
      log(`WARNING: ${stats.failed} of ${stats.total} diagrams did not render`);
    } else {
      log(`all ${stats.total} diagrams rendered`);
    }

    // Let fonts and SVG layout settle before printing.
    await new Promise((r) => setTimeout(r, 1500));

    const outFile = path.join(buildDir, "crm-saas-documentation.pdf");
    await page.pdf({
      path: outFile,
      format: "A4",
      printBackground: true,
      preferCSSPageSize: false,
      margin: { top: "16mm", bottom: "18mm", left: "14mm", right: "14mm" },
      displayHeaderFooter: true,
      headerTemplate: '<div style="font-size:7pt;color:#8a949c;width:100%;padding:0 14mm;">CRM SaaS — Project Documentation</div>',
      footerTemplate:
        '<div style="font-size:7pt;color:#8a949c;width:100%;padding:0 14mm;text-align:right;"><span class="pageNumber"></span> / <span class="totalPages"></span></div>',
      timeout: 240_000,
    });

    const kb = (fs.statSync(outFile).size / 1024).toFixed(0);
    log(`wrote build/crm-saas-documentation.pdf — ${kb} KB`);
    return outFile;
  } finally {
    await browser.close();
  }
}

/* ------------------------------------------------------------------ */

async function main() {
  extractDiagrams();
  if (diagramsOnly) return;

  const htmlFile = await buildHtml();
  if (htmlOnly) return;

  await buildPdf(htmlFile);
}

main().catch((error) => {
  console.error("[docs] build failed:", error);
  process.exitCode = 1;
});
