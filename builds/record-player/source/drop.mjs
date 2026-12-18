// Fig 3: the parts fall straight down in working order. Because every part only moves up and down, two parts that
// stand side by side keep the same front-to-back order at any height, and two that stack are always in stacking order.
// So one fixed painting order is right for the whole build, and `arrange` works it out from the parts' outlines.
export const STAGES = [
  { id: "base", name: "Base", text: "Four feet, then the heavy plinth that everything stands on." },
  { id: "drive", name: "Drive", text: "The motor and its pulley, the platter, and the belt that joins them." },
  { id: "controls", name: "Controls", text: "The speed knob, the adapter for 45s, the lifting lever and the arm rest." },
  { id: "arm", name: "Arm", text: "The pillar and its bearing, then the arm, the cartridge and the counterweight." },
  { id: "record", name: "Record", text: "The mat and the record drop over the spindle, and the platter starts to turn." },
];
export const HEIGHT = 118;                                        // how far each part falls
const FALL = 0.5, BOUNCE = 0.2;
// height above its place, `u` seconds after it lets go: free fall, then one small bounce
export function fallAt(u) {
  if (u <= 0) return HEIGHT;
  if (u < FALL) return HEIGHT * (1 - (u / FALL) ** 2);
  const v = (u - FALL) / BOUNCE;
  return v < 1 ? HEIGHT * 0.03 * 4 * v * (1 - v) : 0;
}

export function makeDrop(T, F, G, MODEL) {
  const A = T.armParts(MODEL.REST), list = [], starts = [], SIDE = A.back;   // SIDE: the way the counterweight slides on
  let t = 0.1;
  const order = (stage, items, gap = 0.15) => { starts[stage] ??= t; for (const i of [].concat(items)) { list.push({ ...i, t0: t, stage }); t += gap; } };
  const both = (items) => { const at = t; items.forEach((i) => { t = at; order(list[list.length - 1].stage, i, 0); }); t = at + 0.15; };
  order(0, F.feet, 0.07); t += 0.1; order(0, F.plinth, 0.3); order(0, F.hinges, 0.08); t += 0.12;
  order(1, F.motor, 0.15); order(1, { name: "steps", foot: F.disc(...T.MOTOR, 8.4), z0: 5, svg: T.pulley(0.5).steps }, 0.1); order(1, F.platter, 0.34);
  order(1, { name: "belt", live: true }, 0.2); order(1, { name: "cap", foot: F.disc(...T.MOTOR, 6.6), z0: 14, svg: T.pulley(0.5).cap }, 0.3);
  order(2, F.dial, 0.1); order(2, { name: "knob", foot: F.disc(...T.KNOB, 9), z0: 1.4, svg: T.knob(-0.75) }, 0.1); order(2, F.adapter, 0.1);
  order(2, { name: "lever", foot: F.rect(80, 88, -45, -20), z0: 0, svg: T.lever(0) }, 0.1); order(2, F.rest, 0.1); order(2, { name: "cue", foot: A.cueFoot, z0: 0, svg: T.cue(0) }, 0.25);
  order(3, F.board, 0.13); order(3, F.pillar, 0.15); order(3, A.base, 0.15); both(A.yokes); order(3, A.tube, 0.22); order(3, A.shell, 0.15);
  order(3, { ...A.weight, slide: SIDE }, 0.45);
  order(4, F.mat, 0.3); order(4, F.record, 0);
  const total = t + FALL + BOUNCE + 0.1;
  return { list: arrange(T, list), starts, total };
}

const gapOf = (p, q) => {                                         // the best line between two outlines, pointing from p to q
  let best = { gap: -1e9, n: [0, 0] };
  for (const [a, b, s] of [[p, q, 1], [q, p, -1]]) {
    const cx = a.reduce((m, v) => m + v[0], 0) / a.length, cy = a.reduce((m, v) => m + v[1], 0) / a.length;
    for (let i = 0; i < a.length; i++) {
      const [x0, y0] = a[i], [x1, y1] = a[(i + 1) % a.length], len = Math.hypot(x1 - x0, y1 - y0);
      if (len < 1e-6) continue;
      let nx = (y1 - y0) / len, ny = (x0 - x1) / len;
      if (nx * (x0 - cx) + ny * (y0 - cy) < 0) { nx = -nx; ny = -ny; }
      const gap = Math.min(...b.map(([x, y]) => nx * (x - x0) + ny * (y - y0)));
      if (gap > best.gap) best = { gap, n: [nx * s, ny * s] };
    }
  }
  return best;
};
// > 0 when a belongs in front of b
export function inFront(T, a, b) {
  const fa = a.name.startsWith("foot"), fb = b.name.startsWith("foot");
  if (fa !== fb) return fa ? -1 : 1;                              // the feet are down and covered by the plinth before anything else falls
  const { gap, n } = gapOf(a.foot, b.foot);
  if (gap > -0.05) return -Math.sign(n[0] * T.V[0] + n[1] * T.V[1]);
  return Math.sign(a.z0 - b.z0);
}
export function arrange(T, list) {
  const live = list.filter((i) => i.live), items = list.filter((i) => !i.live), done = new Set(), out = [], loops = [];
  const band = (i) => { const x = i.foot.map(([x, y]) => T.at([x, y, 0])[0]); return [Math.min(...x), Math.max(...x)]; }, bands = items.map(band);
  const visit = (i, path) => {
    if (done.has(i)) return;
    if (path.includes(i)) { loops.push([...path, i].map((n) => items[n].name).join(" > ")); return; }
    for (let j = 0; j < items.length; j++) if (j !== i && !done.has(j) && bands[i][0] < bands[j][1] && bands[j][0] < bands[i][1] && inFront(T, items[i], items[j]) > 0) visit(j, [...path, i]);
    if (!done.has(i)) { done.add(i); out.push(items[i]); }
  };
  items.forEach((_, i) => visit(i, []));
  out.loops = loops; out.push(...live);
  return out;
}
// parts that would fall through one already in place: same spot seen from above, but belonging underneath it
export function clashes(list) {
  const out = [];
  for (const a of list) for (const b of list) if (!a.live && !b.live && a.t0 > b.t0 && a.z0 < b.z0 - 0.01 && gapOf(a.foot, b.foot).gap < -0.3) out.push(`${a.name} falls through ${b.name}`);
  return out;
}
