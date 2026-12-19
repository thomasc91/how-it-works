// Every part of the lock, drawn from the sizes in model.mjs. World units are millimetres. The build uses this for the
// static art and the page uses the same code to redraw whatever moves.
//
// Painter's order inside the lock, for a plug turned by any angle from 0 to 90 degrees:
//   bore wall and lower shell, plug, blade, key pins, upper shell, drivers and springs, plug nose, the rest of the key.
// A line of sight that enters the bore below the shear line can never meet the cut face above it, which is why the bore
// wall goes first and the upper shell goes after the plug. check.mjs tests the result against ray-cast solids.
export function makeLock(k, G, P, M, uid = "lk") {
  const { R, PINS, BLADE, CRANK, BOLT, FACE, STRIKE } = M, V = G.viewOf(P), RAD = Math.PI / 180, { add3, mul3, dot3, cross3, unit3 } = G;
  const at = (p) => k.iso(p, P), poly = (pts) => k.pathOf(pts.map(at), true), line = (...pts) => k.pathOf(pts.map(at));
  const S = (paths, style) => k.solidSvg(paths, style), L = (d, style) => k.lineSvg(d, style), scale = k.cameraOf(P).k;
  let serial = 0; const nextId = () => `${uid}${(serial = (serial + 1) % 100000)}`;
  const named = (name, svg, cls = "", style = "") => `<g data-n="${name}"${cls ? ` class="${cls}"` : ""}${style ? ` style="${style}"` : ""}>${svg}</g>`;

  // ---- colour sets: each is the kit's nine fills and lines for one material, so any two can be mixed
  const KEYS = ["paper", "face", "top", "shade-0", "shade-1", "shade-2", "shade-3", "hi", "faint"];
  const SETS = {
    steel: [0xf3f3f1, 0xf7f7f5, 0xffffff, 0xd3d3d0, 0xe0e0dd, 0xebebe8, 0xf5f5f3, 0x26262a, 0xc2c2c4],
    brass: [0xe2cd98, 0xe9d6a6, 0xf3e6c3, 0xbd9f5c, 0xcdb273, 0xdcc488, 0xe9d6a4, 0x3b2f14, 0xa88c4d],
    nickel: [0xd9dade, 0xdfe0e3, 0xf0f0f2, 0xa3a4aa, 0xb5b6bb, 0xc9cace, 0xdbdcdf, 0x26262a, 0x96979d],
    dark: [0x2c2c31, 0x2c2c31, 0x4b4b52, 0x131316, 0x1f1f23, 0x2b2b30, 0x3a3a40, 0x000000, 0x5c5c64],
  };
  const mixSet = (a, b, t) => KEYS.map((n, i) => { const p = SETS[a][i], q = SETS[b][i], c = [16, 8, 0].map((s) => Math.round(((p >> s) & 255) * (1 - t) + ((q >> s) & 255) * t)); return `--anatomy-${n}:rgb(${c.join()})`; }).join(";");
  const METAL = { right: mixSet("brass", "brass", 0), wrong: mixSet("nickel", "nickel", 0) };

  // ---- flat shapes. A basis is an origin with three directions: p and q lie in the face, r points out of it at the viewer
  const basis = (o, p, q, r) => ({ o, p, q, r, at: (a, b, c = 0) => add3(o, add3(mul3(p, a), add3(mul3(q, b), mul3(r, c)))) });
  const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
  const plugBasis = (deg, x = 0) => { const s = Math.sin(deg * RAD), c = Math.cos(deg * RAD); return basis([x, 0, 0], X, [0, -s, c], [0, c, s]); };   // x along the key, q up the pins, r out of the cut
  const plugEnd = (deg, x) => { const b = plugBasis(deg, x); return basis([x, 0, 0], b.r, b.q, X); };                                          // the plug's round end, facing +x
  const FILL = ['iso-shade" data-shade="0', 'iso-shade" data-shade="1', 'iso-shade" data-shade="2', 'iso-shade" data-shade="3', "iso-top"];
  const tint = (normal, d) => `<path class="${FILL[G.toneOf(normal, P)]}" d="${d}"/>`;
  const edge = (d, tone = "hi") => `<path class="lk-rim" data-tone="${tone}" d="${d}"/>`;
  const area = (pts) => pts.reduce((s, [x, y], i) => { const [u, v] = pts[(i + 1) % pts.length]; return s + x * v - u * y; }, 0);
  const seen = (n) => dot3(n, V) > 1e-6;

  // A flat part of any outline, r0 to r1 thick, with its r side facing the viewer. Edges marked open were cut only so
  // the drawing could be layered: they get no wall and no line.
  function plate(outer, B, r0, r1, { holes = [], open = () => false, tone = "hi", on = "", crease = "lo", front = null, joint = false } = {}) {
    const rim = [], walls = [], inside = [], creases = [];
    const loops = [[outer, false], ...holes.map((h) => [h, true])].map(([pts, hole]) => (area(pts) > 0 === hole ? [...pts].reverse() : pts));
    loops.forEach((pts, which) => {
      const n = pts.length, isOpen = pts.map((a, i) => open(a, pts[(i + 1) % n]));
      const normals = pts.map((a, i) => { const b = pts[(i + 1) % n]; return unit3(add3(mul3(B.p, b[1] - a[1]), mul3(B.q, a[0] - b[0]))); });
      for (let i = 0; i < n; i++) {
        if (isOpen[i]) continue;
        const a = pts[i], b = pts[(i + 1) % n], prev = (i + n - 1) % n, next = (i + 1) % n, vis = seen(normals[i]);
        const A1 = B.at(...a, r1), B1 = B.at(...b, r1), A0 = B.at(...a, r0), B0 = B.at(...b, r0);
        if (!vis) { rim.push(line(A1, B1)); continue; }
        (which ? inside : walls).push({ d: dot3(mul3(add3(A0, B0), 0.5), V), svg: tint(normals[i], poly([A1, B1, B0, A0])) });
        if (!which) { if (!joint) rim.push(line(A0, B0)); } else inside[inside.length - 1].svg += edge(line(A0, B0), tone);
        for (const [other, p1, p0] of [[prev, A1, A0], [next, B1, B0]]) {
          if (isOpen[other]) continue;
          if (!seen(normals[other])) { if (!which) rim.push(line(p1, p0)); } else if (other === prev && dot3(normals[prev], normals[i]) < 0.94) creases.push(line(p1, p0));
        }
        creases.push(line(A1, B1));
      }
    });
    inside.sort((a, b) => a.d - b.d); walls.sort((a, b) => a.d - b.d);
    const face = loops.map((pts) => poly(pts.map((p) => B.at(...p, r1)))).join("");
    const face0 = front ? `<path class="${front}" fill-rule="evenodd" d="${face}"/>` : tint(B.r, face).replace("<path", '<path fill-rule="evenodd"');
    return { well: inside.map((w) => w.svg).join(""), body: edge(rim.join(""), tone) + walls.map((w) => w.svg).join("") + face0 + on + L(creases.join(""), { tone: crease, className: "iso-crease" }) };
  }
  const solid = (p) => p.well + p.body;

  // keep the part of a polygon that lies inside a convex one, on screen
  function within(subject, clip) {
    const turn = Math.sign(area(clip)); let out = subject;
    for (let i = 0; i < clip.length && out.length; i++) {
      const a = clip[i], b = clip[(i + 1) % clip.length], side = (p) => turn * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])), next = [];
      for (let j = 0; j < out.length; j++) { const p = out[j], q = out[(j + 1) % out.length], s = side(p), t = side(q); if (s >= 0) next.push(p); if (s >= 0 !== t >= 0) next.push([p[0] + ((q[0] - p[0]) * s) / (s - t), p[1] + ((q[1] - p[1]) * s) / (s - t)]); }
      out = next;
    }
    return out;
  }
  // a slot sunk into a face: only what can be seen through its opening
  function recess(B, [a0, a1, b0, b1], deep, { ends = [true, true], cls = "lk-slot", rim = "mid", openRim = [], through = false } = {}) {
    const mouth = [[a0, b0], [a1, b0], [a1, b1], [a0, b1]].map((p) => at(B.at(...p))), bits = [`<path class="${through ? "lk-through" : cls}" data-tone="0" d="${k.pathOf(mouth, true)}"/>`], lines = [];
    const put = (pts, tone) => { const c = within(pts.map(at), mouth); if (c.length > 2) { const d = k.pathOf(c, true); bits.push(`<path class="${cls}" data-tone="${tone}" d="${d}"/>`); } };
    put([B.at(a0, b0, -deep), B.at(a1, b0, -deep), B.at(a1, b1, -deep), B.at(a0, b1, -deep)], 1);
    if (seen(B.q)) put([B.at(a0, b0), B.at(a1, b0), B.at(a1, b0, -deep), B.at(a0, b0, -deep)], 2);
    if (seen(mul3(B.q, -1))) put([B.at(a0, b1), B.at(a1, b1), B.at(a1, b1, -deep), B.at(a0, b1, -deep)], 2);
    if (ends[0] && seen(B.p)) put([B.at(a0, b0), B.at(a0, b1), B.at(a0, b1, -deep), B.at(a0, b0, -deep)], 0);
    if (ends[1] && seen(mul3(B.p, -1))) put([B.at(a1, b0), B.at(a1, b1), B.at(a1, b1, -deep), B.at(a1, b0, -deep)], 0);
    [[0, 1], [1, 2], [2, 3], [3, 0]].forEach(([i, j]) => { if (!openRim.includes(i)) lines.push(k.pathOf([mouth[i], mouth[j]])); });
    return bits.join("") + L(lines.join(""), { tone: rim });
  }
  function box(x0, x1, y0, y1, z0, z1, { tone = "mid", open = false, onX = "", onY = "", onTop = "" } = {}) {
    const c = (x, y, z) => [x, y, z], rims = [line(c(x1, y0, z0), c(x1, y1, z0), c(x0, y1, z0), c(x0, y1, z1), c(x0, y0, z1))];
    if (!open) rims.push(line(c(x0, y0, z1), c(x1, y0, z1), c(x1, y0, z0)));
    return edge(rims.join(""), tone) + tint(Z, poly([c(x0, y0, z1), c(x1, y0, z1), c(x1, y1, z1), c(x0, y1, z1)])) + tint(X, poly([c(x1, y0, z0), c(x1, y1, z0), c(x1, y1, z1), c(x1, y0, z1)])) + tint(Y, poly([c(x0, y1, z0), c(x1, y1, z0), c(x1, y1, z1), c(x0, y1, z1)]))
      + onX + onY + onTop + L(line(c(x1, y0, z1), c(x1, y1, z1), c(x0, y1, z1)) + line(c(x1, y1, z0), c(x1, y1, z1)), { tone: "faint", className: "iso-crease" });
  }
  const arc = (cx, cy, r, from, to, steps) => Array.from({ length: steps + 1 }, (_, i) => { const a = (from + ((to - from) * i) / steps) * RAD; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
  const loopOn = (B, pts, r = 0) => poly(pts.map((p) => B.at(...p, r)));
  function screw(B, a, b, r, turn = 30) {                          // a countersunk head, flush with its face
    const s = Math.sin(turn * RAD) * r * 0.7, c = Math.cos(turn * RAD) * r * 0.7;
    return L(loopOn(B, arc(a, b, r, 0, 345, 23)), { tone: "mid" }) + L(line(B.at(a - c, b - s), B.at(a + c, b + s)), { tone: "mid", free: true });
  }

  // ============================================================ the shell (half of it), and the block at its back
  const JOIN = Math.sqrt(R.shell ** 2 - R.tower ** 2), CROWN = R.top - R.tower, side0 = Math.atan2(JOIN, -R.tower) / RAD;
  const backHalf = [...arc(0, CROWN, R.tower, 90, 180, 10), ...arc(0, 0, R.shell, side0, 270, 22)];        // [y, z] outline from the crown round the hidden side to the bottom
  const whole = [...backHalf, ...backHalf.slice(1, -1).reverse().map(([y, z]) => [-y, z])];
  const CUT = basis([0, 0, 0], X, Z, Y), END = (x) => basis([x, 0, 0], Y, Z, X);
  function rearBlock() {
    const on = L(loopOn(END(R.cut), arc(0, 0, R.plug, 0, 352, 44)), { tone: "lo" });
    return solid(plate(whole, basis([0, 0, 0], Y, Z, X), R.back, R.cut, { tone: "hi", on, crease: "lo" }));
  }
  function boreWall(x0, x1, loose = false) {                                      // what you see inside the empty bore, and the cut strip under it
    const tones = {}, mouths = [[[x0, -R.plug], [x1, -R.plug], [x1, R.plug], [x0, R.plug]].map((p) => at(CUT.at(...p))), arc(0, 0, R.plug, 90, 270, 40).map(([y, z]) => at([x1, y, z]))];   // seen through the cut, and through the open front end
    const n = 30;
    for (let i = 0; i < n; i++) {
      const [a, b] = [90 + (180 * i) / n, 90 + (180 * (i + 1)) / n].map((d) => [Math.cos(d * RAD) * R.plug, Math.sin(d * RAD) * R.plug]), mid = unit3([0, -(a[0] + b[0]), -(a[1] + b[1])]);
      if (!seen(mid)) continue;
      for (const mouth of mouths) { const c = within([[x0, ...a], [x1, ...a], [x1, ...b], [x0, ...b]].map(at), mouth); if (c.length > 2) (tones[G.toneOf(mid, P)] ??= []).push(k.pathOf(c, true)); }
    }
    return `<path class="${loose ? "lk-through" : "lk-bore"}" data-tone="0" d="${mouths.map((m) => k.pathOf(m, true)).join("")}"/>` + Object.entries(tones).map(([t, l]) => `<path class="lk-bore" data-tone="${t}" d="${l.join("")}"/>`).join("");
  }
  const lowerStrip = (x0, x1, loose = false) => edge(line([x0, 0, -R.shell], [x1, 0, -R.shell]) + (loose ? line([x0, 0, -R.shell], [x0, 0, -R.plug]) : "")) + `<path class="lk-cut" d="${loopOn(CUT, [[x0, -R.shell], [x1, -R.shell], [x1, -R.plug], [x0, -R.plug]])}"/>` + L(line([x0, 0, -R.plug], [x1, 0, -R.plug]), { tone: "hi" });
  // the upper half of the cut shell: its top, its cut face with the pin holes drilled through it, and its front end
  function upperShell(x0, x1, pins, loose = false) {
    const out = [], rim = [];
    const ring = [...backHalf, ...arc(0, 0, R.plug, 270, 90, 30)];
    const top = []; let last = 0;
    for (let i = 0; i < backHalf.length - 1; i++) {
      const [a, b] = [backHalf[i], backHalf[i + 1]], nor = unit3([0, b[1] - a[1], a[0] - b[0]]);
      if (a[1] < CROWN - 0.01 || !seen(nor)) break;
      top.push(tint(nor, poly([[x0, ...a], [x1, ...a], [x1, ...b], [x0, ...b]]))); last = i + 1;
    }
    rim.push(line([x0, ...backHalf[last]], [x1, ...backHalf[last]]), poly(ring.map(([y, z]) => [x1, y, z])), line([x0, 0, R.plug], [x1, 0, R.plug]));
    if (loose) rim.push(line([x0, 0, R.plug], [x0, 0, R.top]), line(...backHalf.slice(0, last + 1).map((p) => [x0, ...p])));
    out.push(edge(rim.join("")), top.join(""));
    out.push(tint(X, poly(ring.map(([y, z]) => [x1, y, z]))));
    out.push(L(poly(arc(0, 0, R.plug + 0.75, 270, 90, 30).concat(arc(0, 0, R.plug, 90, 270, 30)).map(([y, z]) => [x1, y, z])), { tone: "faint" }));
    out.push(`<path class="lk-cut" d="${loopOn(CUT, [[x0, R.plug], [x1, R.plug], [x1, R.top], [x0, R.top]])}"/>`);
    for (const x of pins) out.push(hole(x));
    out.push(L(line([x0, 0, R.top], [x1, 0, R.top], [x1, 0, R.plug]), { tone: "mid" }));
    return out.join("");
  }
  function hole(x) {                                               // half of a drilled hole, with the little plug that closes its top
    const r = R.hole, mouth = [[x - r, R.plug], [x + r, R.plug], [x + r, R.cap], [x - r, R.cap]].map((p) => at(CUT.at(...p))), out = [`<path class="lk-hole" data-tone="0" d="${k.pathOf(mouth, true)}"/>`], n = 12, tones = {};
    for (let i = 0; i < n; i++) {
      const [a, b] = [i, i + 1].map((j) => { const g = Math.PI * (j / n); return [x + r * Math.cos(g), -r * Math.sin(g)]; }), mid = unit3([x - (a[0] + b[0]) / 2, -(a[1] + b[1]) / 2, 0]);
      if (!seen(mid)) continue;
      const low = (p) => Math.sqrt(R.plug ** 2 - p[1] ** 2), c = within([[...a, low(a)], [...b, low(b)], [...b, R.cap], [...a, R.cap]].map(at), mouth);
      if (c.length > 2) (tones[G.toneOf(mid, P)] ??= []).push(k.pathOf(c, true));
    }
    for (const [t, l] of Object.entries(tones)) out.push(`<path class="lk-hole" data-tone="${t}" d="${l.join("")}"/>`);
    out.push(`<path class="lk-cap" d="${loopOn(CUT, [[x - r, R.cap], [x + r, R.cap], [x + r, R.top], [x - r, R.top]])}"/>`);
    out.push(L(k.pathOf([mouth[0], mouth[3], mouth[2], mouth[1]]) + line([x - r, 0, R.cap], [x - r, 0, R.top]) + line([x + r, 0, R.cap], [x + r, 0, R.top]), { tone: "mid" }));
    return out.join("");
  }

  // ============================================================ the plug: half a cylinder, turned by deg
  function halfPlug(x0, x1, radius, deg, { loose = false, covered = false } = {}) {
    const B = plugBasis(deg), E = plugEnd(deg, x1), shell = [], n = 36, rimPts = [];
    const rimArc = []; const ringAt = (i) => { const a = (Math.PI * i) / n; return [-radius * Math.sin(a), -radius * Math.cos(a)]; };          // [out of the cut, up]
    const spot = (x, [c, b]) => B.at(x, b, c);
    for (let i = 0; i < n; i++) {
      const a = ringAt(i), b = ringAt(i + 1), g = (Math.PI * (i + 0.5)) / n, nor = add3(mul3(B.r, -Math.sin(g)), mul3(B.q, -Math.cos(g)));
      if (seen(nor)) { shell.push(tint(nor, poly([spot(x0, a), spot(x1, a), spot(x1, b), spot(x0, b)]))); rimArc.push(line(spot(x1, a), spot(x1, b))); }
    }
    const face = [[x0, -radius], [x1, -radius], [x1, radius], [x0, radius]], half = Array.from({ length: n + 1 }, (_, i) => ringAt(i));
    for (const x of [x0, x1]) for (const p of half) rimPts.push(at(spot(x, p)));
    const slotEnd = Math.max(x0, R.slotEnd), runsOut = slotEnd === x0;
    const slot = recess(B, [slotEnd, x1, R.slotLo, R.slotHi], R.slot, { ends: [!runsOut, false], openRim: runsOut ? [1, 3] : [1], through: loose });
    const pieces = [edge(k.pathOf(G.hullOf(rimPts), true)), shell.join(""), `<path class="lk-end" d="${poly(half.map((p) => spot(x1, p)))}"/>`, `<path class="lk-core" d="${loopOn(B, face)}"/>`, slot];
    {
      const mouth = [[0, R.slotLo], [0, R.slotHi], [-R.slot, R.slotHi], [-R.slot, R.slotLo]].map(([r, q]) => at(E.at(r, q))), bits = [];
      const put = (pts, t) => { const c = within(pts.map(at), mouth); if (c.length > 2) bits.push(`<path class="lk-slot" data-tone="${t}" d="${k.pathOf(c, true)}"/>`); };
      put([E.at(-R.slot, R.slotLo), E.at(-R.slot, R.slotHi), E.at(-R.slot, R.slotHi, -3), E.at(-R.slot, R.slotLo, -3)], 1);
      for (const [q, s] of [[R.slotLo, 1], [R.slotHi, -1]]) if (seen(mul3(E.q, s))) put([E.at(0, q), E.at(-R.slot, q), E.at(-R.slot, q, -3), E.at(0, q, -3)], 2);
      pieces.push(`<path class="lk-slot" data-tone="0" d="${k.pathOf(mouth, true)}"/>`, bits.join(""), L(k.pathOf([mouth[0], mouth[3], mouth[2], mouth[1]]), { tone: "mid" }));
      if (!covered) pieces.push(L(rimArc.join(""), { tone: "lo", className: "iso-crease" }), L(line(B.at(x1, -radius), B.at(x1, R.slotLo)) + line(B.at(x1, R.slotHi), B.at(x1, radius)), { tone: "lo" }));
    }
    return pieces.join("");
  }
  // the pin holes in the plug, drawn as the dark gap each pin sits in
  const plugHoles = (pins, deg) => { const B = plugBasis(deg), w = Math.sqrt(R.hole ** 2 - R.slot ** 2), lo = BLADE.lo + R.low; return pins.map((x) => `<path class="lk-hole" data-tone="0" d="${loopOn(B, [[x - 0.4, lo], [x + 0.4, lo], [x + w, lo + 1], [x + w, R.slotHi], [x - w, R.slotHi], [x - w, lo + 1]], -R.slot)}"/>` + `<path class="lk-hole" data-tone="0" d="${loopOn(B, [[x - R.hole, R.slotHi - 0.2], [x + R.hole, R.slotHi - 0.2], [x + R.hole, R.plug], [x - R.hole, R.plug]])}"/>` + L(line(B.at(x - R.hole, R.slotHi), B.at(x - R.hole, R.plug)) + line(B.at(x + R.hole, R.slotHi), B.at(x + R.hole, R.plug)), { tone: "mid" })).join(""); };

  // ============================================================ pins: whole turned parts, shown where the cut leaves them in view
  function turned(name, x, from, prof, deg, style, lean = 0) {
    const B = plugBasis(deg), o = B.at(x, from, lean), F = G.frameOf(o, B.q, X, B.r), front = [], grow = 0.45 / scale;
    for (const [s, r] of prof) for (let i = 0; i <= 16; i++) front.push(at(G.pointOf(F, s, r ? r + grow : 0, (Math.PI * i) / 16)));
    const id = nextId(), rect = (b, q0, q1) => loopOn(b, [[x - R.hole, q0], [x + R.hole, q0], [x + R.hole, q1], [x - R.hole, q1]]);
    const clip = `<clipPath id="${id}"><path d="${k.pathOf(G.hullOf(front), true)}"/><path d="${rect(B, R.slotLo, R.plug)}"/><path d="${loopOn(B, [[x - 3, R.slotLo], [x + 3, R.slotLo], [x + 3, R.slotHi], [x - 3, R.slotHi]])}"/>${deg < 3 ? `<path d="${rect(CUT, R.plug, R.cap)}"/>` : ""}</clipPath>`;
    const peak = Math.max(...prof.map(([, r]) => r)), seams = prof.filter(([s, r], i) => i && i < prof.length - 1 && r === peak).map(([s]) => s);
    return named(name, `${clip}<g clip-path="url(#${id})">${S(G.solidOf(prof, F, P, { steps: 30 }), { tone: "hi", crease: "faint" })}</g>`, "lk-pin", style);
  }
  const KEYPIN = (n) => [[0, 0.5], [1, R.pin], [n - 0.2, R.pin], [n - 0.11, 1.1], [n - 0.04, 0.65], [n, 0]], DRIVER = [[0, 1.3], [0.2, R.pin], [R.driver - 0.2, R.pin], [R.driver, 1.3]];
  const leanAt = (deg) => (R.plug * Math.sin(deg * RAD)) / 2;          // a pin caught across the shear line shifts by half the plug's movement
  const blocking = (off) => Math.max(0, Math.min(1, (Math.abs(off) - 0.05) / 0.22));
  const keyPinSvg = (s, i, deg, length = M.keyPin[i]) => turned(`keypin${i}`, s.x, s.tip, KEYPIN(length), deg, mixSet("brass", "dark", s.off > 0 ? blocking(s.off) : 0), s.off > 0.06 && deg < 3 ? leanAt(deg) : 0);
  function driverSvg(s, i, deg) {
    const up = s.driverTop, turns = 8, rr = 1.12, n = turns * 22, back = [], front = [];
    const lay = 0.14, climb = (t) => (t < 1 ? lay * t ** 2 : t > turns - 1 ? 1 - lay * (turns - t) ** 2 : lay + ((1 - 2 * lay) * (t - 1)) / (turns - 2));   // each end is laid flat, as on a real spring
    let run = [], near = null;
    for (let j = 0; j <= n; j++) {
      const a = (j / 22) * Math.PI * 2, p = [s.x + rr * Math.cos(a), rr * Math.sin(a), up + 0.2 + (R.cap - up - 0.4) * climb(j / 22)], f = V[0] * Math.cos(a) + V[1] * Math.sin(a) > 0;
      if (near !== null && f !== near) { run.push(at(p)); (near ? front : back).push(k.pathOf(run)); run = []; }
      near = f; run.push(at(p));
    }
    (near ? front : back).push(k.pathOf(run));
    const wire = (d, cls) => `<path class="lk-wire ${cls}" d="${d}"/>`;
    const spring = wire(back.join(""), "lk-far") + wire(front.join(""), "lk-edge") + wire(front.join(""), "lk-core2");
    return turned(`driver${i}`, s.x, s.split, DRIVER, 0, mixSet("steel", "dark", s.off < 0 ? blocking(s.off) : 0), s.off < -0.06 && deg < 3 ? -leanAt(deg) : 0) + `<g class="lk-spring">${spring}</g>`;
  }

  // ============================================================ the keys
  const circle = (x, y, r, n = 48) => arc(x, y, r, 0, 360 - 360 / n, n - 1);
  const HEADS = {
    right: { top: [...arc(26.2, -0.5, 10, 146.6, -153.3, 46)], hole: circle(31.8, -0.5, 2.4, 30), ring: circle(26.2, -0.5, 8.8, 60) },
    wrong: { top: [[17.4, 5], [17.4, 5.5], ...arc(21.4, 5.5, 4, 180, 90, 8).slice(1), ...arc(32, 5.5, 4, 90, 0, 8), ...arc(32, -6.5, 4, 0, -90, 8), ...arc(21.4, -6.5, 4, -90, -180, 8), [17.4, -5]], hole: circle(31.2, -0.5, 2.4, 30), ring: [...arc(21.4, 5.5, 2.8, 180, 90, 8), ...arc(32, 5.5, 2.8, 90, 0, 8), ...arc(32, -6.5, 2.8, 0, -90, 8), ...arc(21.4, -6.5, 2.8, -90, -180, 8)] },
  };
  // the part of a key between x = a and x = b, in the key's own coordinates, as a [x, up] outline
  function keyOutline(prof, a, b, head) {
    const lo = BLADE.lo, under = (x) => lo + Math.max(0, -9 - x), xs = [Math.max(a, BLADE.tip), Math.min(b, BLADE.shoulder)];
    const top = [[xs[0], lo + M.heightAt(prof, xs[0])], ...prof.filter(([x]) => x > xs[0] + 1e-6 && x < xs[1] - 1e-6).map(([x, h]) => [x, lo + h]), [xs[1], lo + M.heightAt(prof, xs[1])]];
    const bottom = []; if (xs[0] < -9) { bottom.push([xs[0], under(xs[0])]); if (xs[1] > -9) bottom.push([-9, lo]); } else bottom.push([xs[0], lo]);
    if (head && b > BLADE.shoulder) return [...top, [BLADE.shoulder + 0.1, 3], [BLADE.shoulder + 0.1, 5], ...head.top, ...bottom.slice().reverse()];
    return [...top, [xs[1], under(xs[1])], ...bottom.slice().reverse()];
  }
  function grooveOn(B, a, b, full, r1) {                          // the groove milled along the blade
    const g0 = -3.9, g1 = -2.9, ga = Math.max(a, BLADE.tip), gb = full ? 17 : Math.min(b, 17); if (gb <= ga) return "";
    const left = ga < -10.1 ? [[-10.1, g0], [ga, Math.max(g0, BLADE.lo - 9 - ga)], [ga, g1]] : [[ga, g0], [ga, g1]], right = full ? arc(16.5, (g0 + g1) / 2, (g1 - g0) / 2, 90, -90, 8) : [[gb, g1], [gb, g0]], top = left[left.length - 1];
    const rims = full ? line(...[top, ...right, left[0]].map((p) => B.at(...p, r1))) : line(B.at(...top, r1), B.at(...right[0], r1)) + line(B.at(...right[1], r1), B.at(...left[0], r1));
    return `<path class="lk-groove" d="${loopOn(B, [...left, ...right], r1)}"/>` + L(rims, { tone: "lo", className: "iso-crease" });
  }
  // nothing in the lock ever covers the groove, so a key in pieces gets it once, last, in one run
  const groove = (name, pose) => { const b = plugBasis(pose.deg ?? 0); return named(`key-${name}`, grooveOn(basis([pose.dx ?? 0, pose.dy ?? 0, pose.dz ?? 0], b.p, b.q, b.r), BLADE.tip, 99, true, BLADE.half), "lk-key", METAL[name] ?? METAL.wrong); };
  // one piece of a key in a pose { dx, dy, dz, deg }. Ends that were only cut for layering stay unmarked
  function keyPiece(name, prof, pose, a, b, r0, r1, { cap = false, groove = false, top = false } = {}) {
    if (b <= BLADE.tip + 0.01 || b - a < 0.01) return "";
    const B0 = plugBasis(pose.deg ?? 0), B = basis([pose.dx ?? 0, pose.dy ?? 0, pose.dz ?? 0], B0.p, B0.q, B0.r), head = HEADS[name], full = b > BLADE.shoulder && head;
    const lowX = Math.max(a, BLADE.tip), near = (x, y) => Math.abs(x - y) < 1e-6;
    const open = (p, q) => (top && p[1] <= BLADE.lo + 0.401 && q[1] <= BLADE.lo + 0.401) || near(p[0], q[0]) && ((a > BLADE.tip && near(p[0], lowX)) || (!full && !cap && near(p[0], Math.min(b, BLADE.shoulder))));
    let on = groove ? grooveOn(B, a, b, full, r1) : "";
    if (full) on += L(loopOn(B, head.ring, r1), { tone: "lo" }) + L(loopOn(B, head.hole.map(([x, y]) => { const cx = head.hole.reduce((s, p) => s + p[0], 0) / head.hole.length; return [cx + (x - cx) * 1.35, -0.5 + (y + 0.5) * 1.35]; }), r1), { tone: "lo" });
    return named(`key-${name}`, solid(plate(top ? keyOutline(prof, a, b, null).map(([x, u]) => [x, Math.max(u, BLADE.lo + 0.4)]) : keyOutline(prof, a, b, full && head), B, r0, r1, { holes: full ? [head.hole] : [], open, tone: "hi", on, crease: "faint", joint: r0 === 0 })), "lk-key", METAL[name] ?? METAL.wrong);
  }
  // the blade where it lies in the keyway: what shows through the slot behind the cut, then the half that stands proud
  function bladeIn(name, prof, pose, a, b, opts = {}) {
    if (b <= BLADE.tip + 0.01) return "";
    const id = nextId(), B = plugBasis(pose.deg ?? 0), [x0, x1] = opts.slot ?? [R.slotEnd, R.face + R.nose], E = plugEnd(pose.deg ?? 0, x1);
    const back = keyPiece(name, prof, pose, a, b, -BLADE.half, 0, { cap: opts.cap });
    return `<clipPath id="${id}"><path d="${loopOn(B, [[x0, R.slotLo], [x1, R.slotLo], [x1, R.slotHi], [x0, R.slotHi]])}"/>${opts.cap ? `<path d="${loopOn(E, [[0.02, R.slotLo], [0.02, R.slotHi], [-R.slot, R.slotHi], [-R.slot, R.slotLo]])}"/>` : ""}</clipPath><g clip-path="url(#${id})">${back}</g>` + keyPiece(name, prof, pose, a, b, 0, BLADE.half, { cap: opts.cap, groove: opts.cap });
  }
  // the blade and the key pins that ride on it. Once the plug has turned far enough to look at the key from its other
  // side, the metal beside each pin comes in front of it, so that stretch of blade is painted again after the pin
  function bladeAndPins(name, prof, list, pose, deg, { from = BLADE.tip, to = R.face, cap = false, slot, length } = {}) {
    const out = [], up = dot3(plugBasis(deg).q, V), key = { ...pose, deg }, dx = pose?.dx ?? 0;
    if (name) out.push(bladeIn(name, prof, key, Math.max(BLADE.tip, from - dx), to - dx, { cap, slot }));
    const order = list.map((s, i) => [s, i]).sort((a, b) => a[0].x - b[0].x);
    order.forEach(([s, i], n) => {
      out.push(keyPinSvg(s, i, deg, length));
      if (!name || deg < 3) return;
      const left = n ? (order[n - 1][0].x + s.x) / 2 : from, right = n < order.length - 1 ? (order[n + 1][0].x + s.x) / 2 : to;
      const a = up < -V[0] ? left : up < 0 ? s.x - 0.5 : s.x + 0.5;
      if (up < V[0]) out.push(keyPiece(name, prof, key, Math.max(from, a), right, 0, BLADE.half, { cap: cap && right === to, groove: cap, top: !cap }));
    });
    return out.join("");
  }

  return { P, V, at, S, L, line, poly, named, plate, solid, recess, box, basis, plugBasis, plugEnd, arc, loopOn, screw, edge, tint, X, Y, Z, CUT, END, R, HEADS, backHalf, whole, keyOutline, KEYPIN, DRIVER,
    rearBlock, boreWall, lowerStrip, upperShell, halfPlug, plugHoles, keyPinSvg, driverSvg, keyPiece, groove, bladeIn, bladeAndPins, nextId };
}
