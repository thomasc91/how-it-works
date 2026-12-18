// node site/build.mjs  ->  index.html, the list in README.md, and the bar at the top of every build's page.
// Each build is a folder in builds/ with index.html (the page), prompt.txt, about.json and source/.
// builds/order.json sets the order of the gallery. Run this after changing any of them.
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), ".."), at = (...p) => join(ROOT, ...p), read = (...p) => readFileSync(at(...p), "utf8");
const URL_ = "https://thomasc91.github.io/how-it-works", REPO = "https://github.com/thomasc91/how-it-works";
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const LIMIT = 1000;                                                 // one ManyChat message

const order = JSON.parse(read("builds", "order.json")), problems = [];
for (const d of readdirSync(at("builds"), { withFileTypes: true })) if (d.isDirectory() && !order.includes(d.name)) problems.push(`builds/${d.name} is not in builds/order.json`);
const builds = order.map((slug) => {
  for (const f of ["index.html", "prompt.txt", "about.json", "source"]) if (!existsSync(at("builds", slug, f))) problems.push(`builds/${slug}/${f} is missing`);
  if (problems.length) return { slug };
  const about = JSON.parse(read("builds", slug, "about.json")), prompt = read("builds", slug, "prompt.txt").replace(/\r/g, "").trim(), n = [...prompt].length;
  if (n > LIMIT) problems.push(`builds/${slug}/prompt.txt is ${n} characters, over ${LIMIT}`);
  for (const k of ["name", "line", "play", "date"]) if (!about[k] || /TODO/.test(about[k])) problems.push(`builds/${slug}/about.json needs "${k}"`);
  if (/TODO/.test(prompt)) problems.push(`builds/${slug}/prompt.txt is not written yet`);
  return { slug, prompt, hide: [], ...about };
});
// nothing from the author's own computer may go online
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (["node_modules", ".git"].includes(e.name) ? [] : e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
for (const f of walk(ROOT)) if (/\.(html|mjs|js|css|json|txt|md|ts|tsx)$/.test(f) && !f.endsWith(join("site", "build.mjs"))) { const m = readFileSync(f, "utf8").match(/[A-Z]:[\\/]+Users[\\/]|pc-files|agent-(?:vault|config)|[\w.]+@gmail\.com/i); if (m) problems.push(`${f.slice(ROOT.length + 1)} contains "${m[0]}"`); }
if (problems.length) { console.error(problems.join("\n")); process.exit(1); }

// ---- each build's own page gets a bar back to the gallery, and a quiet mode for being shown inside it
for (const b of builds) {
  const hide = [".hw-bar", ...b.hide].map((q) => `html.hw-embed ${q}`).join(",");
  const bar = `<!--hw--><style>.hw-bar{display:flex;flex-wrap:wrap;gap:4px 20px;justify-content:space-between;padding:12px 16px;border-bottom:1px solid color-mix(in srgb,currentColor 22%,transparent);font:15px/1.5 ui-sans-serif,system-ui,"Segoe UI",sans-serif}.hw-bar a{color:var(--anatomy-strong);text-underline-offset:3px}${hide}{display:none!important}html.hw-embed{overflow:hidden}html.hw-embed .iso-page{width:auto!important;margin:0!important;padding:1px 1px 4px}html.hw-embed .iso-figure:first-of-type{margin-top:0!important}</style><nav class="hw-bar" aria-label="Gallery"><a href="../../#${b.slug}">How it works</a><a href="../../#${b.slug}/prompt">Open the prompt</a></nav><script>if(/[?&]embed\\b/.test(location.search)){document.documentElement.classList.add("hw-embed");addEventListener("DOMContentLoaded",()=>{const m=document.querySelector(".iso-page"),say=()=>parent.postMessage({hw:"${b.slug}",height:Math.ceil(m.getBoundingClientRect().height)},"*");new ResizeObserver(say).observe(m);say()})}</script><!--/hw-->`;
  const page = read("builds", b.slug, "index.html").replace(/<!--hw-->[\s\S]*?<!--\/hw-->/, "");
  writeFileSync(at("builds", b.slug, "index.html"), page.replace(/(<body[^>]*>)/, (m) => m + bar));
}

// ---- the gallery
const section = (b) => `<section class="build" id="${b.slug}">
<div class="words"><div class="stick">
<h2>${esc(b.name)}</h2>
<p>${esc(b.line)}</p>
<p>${esc(b.play)}</p>
<a class="main" href="builds/${b.slug}/prompt.txt" data-prompt="${b.slug}">Open the prompt</a>
<p class="links"><a href="builds/${b.slug}/">Full page</a><a href="${REPO}/tree/main/builds/${b.slug}/source">Source code</a></p>
</div></div>
<iframe src="builds/${b.slug}/?embed" title="${esc(b.name)}" loading="lazy" style="--wide:${b.height?.[0] ?? 900}px;--narrow:${b.height?.[1] ?? 700}px"></iframe>
</section>`;
const TEMPLATE = read("site", "your-own.txt").replace(/\r/g, "").trim();
const html = read("site", "page.html").replace(/\{\{(\w+)\}\}/g, (_, k) => ({
  url: URL_, repo: REPO, css: read("site", "page.css"), js: read("site", "page.js"),
  nav: builds.map((b) => `<a href="#${b.slug}">${esc(b.name)}</a>`).join(""),
  builds: builds.map(section).join("\n"), template: esc(TEMPLATE),
  data: JSON.stringify(Object.fromEntries(builds.map((b) => [b.slug, { name: b.name, prompt: b.prompt }]))).replace(/</g, "\\u003c"),
})[k]);
writeFileSync(at("index.html"), html);

const row = (b) => `| [${b.name}](${URL_}/builds/${b.slug}/) | ${b.line} | [Prompt](builds/${b.slug}/prompt.txt) | [Source](builds/${b.slug}/source) | ${b.date} |`;
writeFileSync(at("README.md"), read("README.md").replace(/<!--builds-->[\s\S]*?<!--\/builds-->/, () => `<!--builds-->\n| Build | What it shows | Prompt | Source | Built |\n| --- | --- | --- | --- | --- |\n${builds.map(row).join("\n")}\n<!--/builds-->`));
console.log(`gallery built: ${builds.length} builds, prompts ${builds.map((b) => [...b.prompt].length).join(", ")} characters`);
