// node add.mjs <slug> "<Name>"  ->  starts a new build: builds/<slug>/ with about.json, prompt.txt and source/ to fill in.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
const [slug, name] = process.argv.slice(2);
if (!/^[a-z0-9-]+$/.test(slug ?? "") || !name) { console.error('Use: node add.mjs water-wheel "Water wheel"'); process.exit(1); }
const dir = `builds/${slug}`; if (existsSync(dir)) { console.error(`${dir} already exists`); process.exit(1); }
mkdirSync(`${dir}/source`, { recursive: true });
writeFileSync(`${dir}/about.json`, JSON.stringify({ name, line: "TODO: one sentence on how it works", play: "TODO: one sentence on what to try", date: new Date().toLocaleDateString("en-CA"), hide: [], height: [900, 700] }, null, 2) + "\n");
writeFileSync(`${dir}/prompt.txt`, "TODO: the prompt, up to 1,000 characters\n");
const order = JSON.parse(readFileSync("builds/order.json", "utf8")); writeFileSync("builds/order.json", JSON.stringify([...order, slug], null, 2) + "\n");
console.log(`Started ${dir}. Put the finished page at ${dir}/index.html and its code in ${dir}/source/, fill in about.json and prompt.txt, then run: npm run build`);
