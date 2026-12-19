// Cameras, and the order things are painted in. Groups with a name are the ones the page moves.
export function views(k, MODEL) {
  const U = 0.05, { SPAN, RISE } = MODEL, W1 = 1280, H1 = 1000, W2 = 1280, H2 = 800;
  const box = (x0, x1, y0, y1, z0, z1) => [x0, x1].flatMap((x) => [y0, y1].flatMap((y) => [z0, z1].map((z) => [x * U, y * U, z * U])));
  const P1 = k.fitProjection([...box(-800, SPAN + 800, -700, 940, -1100, -960), ...box(SPAN - 800, SPAN - 200, -200, 200, RISE, RISE + 1860)], W1, H1, { pad: 14, azimuth: 110, elevation: 21 });
  const P2 = k.fitProjection(box(200, 1860, -300, 470, -205, 370), W2, H2, { pad: 0, azimuth: 98, elevation: 13 });
  return { W1, H1, P1, W2, H2, P2 };
}
const g = (name, svg = "", more = "") => `<g data-g="${name}"${more}>${svg}</g>`, path = (name, cls, d = "", more = "") => `<path data-g="${name}" class="${cls}" d="${d}"${more}/>`, EO = ' fill-rule="evenodd"';

export function figureOne(MODEL, T, C) {
  const { M } = MODEL, far = C.balustrade(-1), near = C.balustrade(1), hd = C.railDrive(), steel = (poly, y) => T.slab(poly, ...y, { tone: "hi" });
  const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join(""), chain = (n) => path(n + "-a", "es-link") + path(n + "-b", "es-link es-odd") + path(n + "-c", "es-pins");
  return [
    C.base(), C.pads(), C.under(), C.shell(), hd.plate, chain("grip"), hd.low, T.handUnder(-1), path("marks-under", "es-mark"), hd.high, path("roll", "iso-line", "", ' data-tone="hi"'),
    far.deck, far.glass, far.inlet, far.rail, path("marks-far", "es-mark"),
    g("under", `<g class="es-step">${T.stepSvg(0)}</g>`, ` data-copies="${M.steps}"`), C.shaft("high"), C.shaft("low"), C.drive(), g("over"),
    C.nearArms().map((a) => T.slab(a.poly, ...a.y, { tone: "mid" })).join(""), T.RAILS.trailBack.map((p) => steel(p, T.Y.trail)).join(""), g("trail", `<g>${T.wheels.trail}</g>`, ` data-copies="${M.steps}"`), path("trail-spin", "iso-line", "", ' data-tone="hi"'), T.RAILS.trailFront.map((p) => steel(p, T.Y.trail)).join(""),
    path("cog-low-back", "es-cog-back", "", EO) + path("cog-low", "es-cog", "", EO) + path("cog-high-back", "es-cog-back", "", EO) + path("cog-high", "es-cog", "", EO), chain("chain"),
    T.RAILS.chain.map((p) => steel(p, T.Y.wheel)).join(""), g("wheels", `<g>${T.wheels.chain}</g>`, ` data-copies="${M.steps}"`), path("wheel-spin", "iso-line", "", ' data-tone="hi"'),
    C.cap("low", 378, 400, 78), C.cap("high", 378, 430, 78), C.nearBeam(), C.nearPosts(),
    path("gear-big-back", "es-cog-back") + path("gear-big", "es-cog es-plate") + path("gear-big-bolts", "es-pins") + C.cap("high", 496, 506, 60) + path("gear-small-back", "es-cog-back") + path("gear-small", "es-cog es-plate") + path("gear-small-bolts", "es-pins"), chain("drive"),
    C.floor("low"), C.floor("high"),
    g("riders", many(8, (i) => `<g class="es-rider">${C.rider(i)}</g>`), ` data-copies="2"`),
    g("rail-near", near.deck + near.glass + near.inlet + near.rail + path("marks-near", "es-mark"), ' class="es-piece"'),
    [3, 2, 1, 0].map((i) => g("panel-" + i, C.cladding(i), ' class="es-piece"')).join(""), g("panel-end", C.endPanel(), ' class="es-piece"'),
  ].join("");
}

// The two tracks close up, where the steps start to rise. Only the near side is drawn.
export const CLOSE = { from: 30, to: 2350, plates: [770, 1780] };
export function figureTwo(k, MODEL, T) {
  const { M } = MODEL, { slab, strip, path: track, Y, D } = T, { from, to } = CLOSE, steel = { tone: "hi" };
  const n = Math.ceil((to - from) / M.pitch) + 2, copies = ` data-copies="${n}"`;
  const trailS = (x) => x + MODEL.A;
  // a post bolted to both tracks
  const post = (x) => {
    const p = MODEL.upper(MODEL.sAt(x)), q = MODEL.upper(MODEL.sAt(trailS(x))), zc = p.z + T.c1 / Math.cos(p.a), zt = q.z - MODEL.B + T.t1 / Math.cos(q.a), w = 24, sl = Math.tan(p.a);
    return slab([[x - w, -900], [x + w, -900], [x + w, zc + w * sl], [x - w, zc - w * sl]], ...Y.post, { tone: "mid" }) + D([[x, Y.post[1], zc - 24], [x, Y.post[1], zt - 14]], { tone: "hi", size: 5 });
  };
  const arm = (x) => { const q = MODEL.upper(MODEL.sAt(trailS(x))), z = q.z - MODEL.B + T.t1 / Math.cos(q.a), sl = Math.tan(q.a), w = 24; return slab([[x - w, z - 22 - w * sl], [x + w, z - 22 + w * sl], [x + w, z + w * sl], [x - w, z - w * sl]], Y.trail[0], Y.post[0], { tone: "mid" }); };
  return [
    g("steps2", `<g class="es-step">${T.stepSvg(0)}</g>`, copies), CLOSE.plates.map(arm).join(""),
    slab(strip(track.trailUp(from + 60, to + 300), T.t0, T.t1), ...Y.trail, steel), g("trail2", `<g>${T.wheels.trail}</g>`, copies), path("trail-spin2", "iso-line", "", ' data-tone="hi"'),
    path("chain2-a", "es-link") + path("chain2-b", "es-link es-odd") + path("chain2-c", "es-pins"),
    slab(strip(track.chainUp(from, to), T.c0, T.c1), ...Y.wheel, steel), g("wheels2", `<g>${T.wheels.chain}</g>`, copies), path("wheel-spin2", "iso-line", "", ' data-tone="hi"'),
    `<defs><linearGradient id="ec-fade" x1="0" y1="750" x2="0" y2="790" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient><mask id="ec-foot" maskUnits="userSpaceOnUse" x="-40" y="-40" width="1360" height="840"><rect x="-40" y="-40" width="1360" height="840" fill="url(#ec-fade)"/></mask></defs><g mask="url(#ec-foot)">${CLOSE.plates.map(post).join("")}</g>`,
  ].join("");
}
