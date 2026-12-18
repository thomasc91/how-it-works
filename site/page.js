const $ = (q) => document.querySelector(q), box = $("#prompt"), text = $("#prompt-text");
// each figure says how tall it is, so it never scrolls inside the page
addEventListener("message", (e) => { if (e.data && BUILDS[e.data.hw]) { const f = document.querySelector(`#${e.data.hw} iframe`); if (f && e.source === f.contentWindow) f.style.height = e.data.height + "px"; } });

function open(slug, push) {
  const b = BUILDS[slug]; if (!b) return;
  $("#prompt-name").textContent = b.name; text.textContent = b.prompt; text.scrollTop = 0;
  if (!box.open) box.showModal();
  if (push) history.replaceState(null, "", `#${slug}/prompt`);
}
box.addEventListener("close", () => { const m = location.hash.match(/^#(.+)\/prompt$/); if (m) history.replaceState(null, "", `#${m[1]}`); });
box.addEventListener("click", (e) => { if (e.target === box || e.target.closest("[data-close]")) box.close(); });
for (const a of document.querySelectorAll("[data-prompt]")) a.addEventListener("click", (e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); open(a.dataset.prompt, true); });
// a link such as #trebuchet/prompt opens that prompt straight away
function arrive() { const m = location.hash.match(/^#(.+)\/prompt$/); if (m && BUILDS[m[1]]) { document.getElementById(m[1]).scrollIntoView({ behavior: "instant" }); open(m[1]); } }
addEventListener("hashchange", arrive); arrive();

for (const b of document.querySelectorAll("[data-copy]")) b.addEventListener("click", async () => {
  const from = document.getElementById(b.dataset.copy), was = b.textContent;
  try { await navigator.clipboard.writeText(from.textContent.trim()); b.textContent = "Copied"; }
  catch { getSelection().selectAllChildren(from); b.textContent = "Selected"; }
  setTimeout(() => { b.textContent = was; }, 1800);
});

const links = new Map([...document.querySelectorAll(".top nav a")].map((a) => [a.hash.slice(1), a]));
const watch = new IntersectionObserver((list) => { for (const e of list) { const a = links.get(e.target.id); if (!e.isIntersecting) { a.removeAttribute("aria-current"); continue; } for (const l of links.values()) l.removeAttribute("aria-current"); a.setAttribute("aria-current", "true"); a.parentElement.scrollTo({ left: a.offsetLeft - a.parentElement.offsetLeft - 40 }); } }, { rootMargin: "-30% 0px -69% 0px" });
for (const s of document.querySelectorAll(".build")) watch.observe(s);
