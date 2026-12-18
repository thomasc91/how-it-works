// The order of work. Every part starts at an offset from its place and slides home; nothing is re-sorted while it
// moves, so check.mjs proves that the painting order holds at every moment.
export const STEPS = [
  { id: "ground", name: "Ground frame", text: "Four cross timbers go down first. Two long sills and the stone's trough lie across them." },
  { id: "frames", name: "A-frames", text: "Two legs, a tie and foot irons make each side. A bearing block for the axle caps each pair of legs." },
  { id: "shores", name: "Shores", text: "Sloping props run from the outer timbers to the legs and stop the frames tipping sideways." },
  { id: "beam", name: "Beam", text: "Iron hoops and rope bindings slide over the tapered beam. The release finger goes on the thin end." },
  { id: "axle", name: "Axle", text: "The beam is lowered between the frames, then the axle slides through both blocks and is pinned." },
  { id: "weight", name: "Counterweight", text: "Two iron straps and a yoke hang from the short arm. The box is hoisted up under the yoke and filled with stones." },
  { id: "winch", name: "Winch and hook", text: "The winch that pulls the long arm down stands outside the frame. The hook that holds the beam goes beside the trough." },
  { id: "sling", name: "Sling and stone", text: "The stone sits in its pouch on the trough, and two cords run from the pouch to the tip of the beam." },
];
export const LIFT = 92;                                           // how far above its place the beam is dressed

export function makeAssembly(T, F, pose) {
  const list = [], starts = [];
  let t = 0.5;
  const start = () => { starts.push(t); };
  // who: name or test; from: offset [x, y, z]; d: seconds it takes; gap: seconds until the next part sets off
  const plan = new Map();
  const add = (names, from, { d = 0.75, gap = 0.14, ride } = {}) => { for (const n of [].concat(names)) { plan.set(n, { t0: t, d, from, ride }); t += gap; } };
  const rest = (s) => { t += s; };

  start();                                                         // 1 ground frame
  add(["cross0", "cross1", "cross2", "cross3"], [0, 0, 46]);
  rest(0.3); add(["far.sill", "near.sill"], [0, 0, 40], { gap: 0.2 });
  rest(0.2); add(["floor", "farRail", "rail"], [0, 0, 34], { gap: 0.16 }); rest(1);
  start();                                                         // 2 A-frames
  for (const j of ["far.", "near."]) {
    add(j + "legRear", [-26, 0, 34], { gap: j === "far." ? 0.75 : 0.35 });
    if (j === "far.") add(j + "kneeRear", [30, 0, 0]);
    add(j + "tie", [44, 0, 0], { gap: 0.2 });
    if (j === "far.") add(j + "kneeFront", [44, 0, 0], { gap: 0.75 });
    add(j + "legFront", [34, 0, 34], { gap: 0.3 });
    add([j + "gussetRear", j + "gussetFront"], [0, j === "far." ? 9 : 24, 0], { d: 0.55 });
    rest(0.15); add(j + "block", [0, 0, 44], { gap: 0.35 });
  }
  rest(0.8);
  start();                                                         // 3 shores
  add(["far.shoreRear", "far.shoreFront"], [0, -34, 0], { gap: 0.2 });
  add(["near.shoreRear", "near.shoreFront"], [0, 34, 0], { gap: 0.2 });
  rest(0.25); add(["far.chockRear", "far.chockFront", "near.chockRear", "near.chockFront"], [0, 0, 18], { d: 0.45, gap: 0.1 }); rest(0.8);
  start();                                                         // 4 the beam, dressed in the air
  const u = pose.beam.u, along = (m) => [u[0] * m, 0, u[2] * m], LONG = 124;
  add(["arm", "butt"], [0, 0, 34], { d: 0.8, gap: 0, ride: "beam" }); rest(0.75);
  for (const s of [13, 34, 55, 76, 97]) add("hoop" + s, along(LONG - s + 16), { d: 0.8, gap: 0.16, ride: "beam" });
  for (const s of [-11, -24]) add("hoop" + s, along(-(38 + s) - 16), { d: 0.7, gap: 0.16, ride: "beam" });
  rest(0.35); add(["whipping103.5", "whipping120.5"], along(22), { d: 0.5, gap: 0.12, ride: "beam" });
  add("finger", along(24), { d: 0.6, ride: "beam" });
  add(["cheek", "pin"], [0, 22, 0], { d: 0.55, ride: "beam" }); rest(0.8);
  start();                                                         // 5 lower it in, slide the axle through
  const lower = { t0: t, d: 1.5 }; rest(1.6);
  const axle = { t0: t, d: 1.5, from: 96 }; rest(1.35);
  add("near.washer", [0, 26, 0], { d: 0.5, gap: 0.45 }); add("near.linchpin", [0, 0, 22], { d: 0.45 }); rest(0.8);
  start();                                                         // 6 the counterweight
  add(["link-1", "strap-1", "strap1", "link1", "yoke"], [52, 0, 0], { d: 0.9, gap: 0 }); rest(1);
  add("box", [26, 0, -54], { d: 1.2, gap: 0 }); rest(1.2);
  const fill = { t0: t, d: 1.7 }; rest(2.5);
  start();                                                         // 7 winch and hook
  add(["winch.skid0", "winch.skid1"], [-34, 0, 0], { gap: 0.12 }); add(["winch.cheek0", "winch.cheek1"], [0, 0, 30], { gap: 0.12 });
  rest(0.2); add("winch.drum", [0, 0, 34], { gap: 0.25 }); add("winch.shaft", [0, 20, 0], { d: 0.5, gap: 0.2 }); add("wheel", [0, 30, 0], { gap: 0.3 }); add("winchRope", [0, 0, 0], { d: 0.5 });
  add("foot", [-30, 0, 0], { d: 0.6 }); add(["hook", "post", "boss"], [-30, 0, 0], { d: 0.6, gap: 0 }); rest(0.65);
  const hook = { t0: t, d: 0.5 }; rest(1.1);
  start();                                                         // 8 sling, stone and what lies about
  add("stone", [0, 0, 40], { d: 0.8 }); rest(0.6);
  const cords = { t0: t, d: 0.9 }; rest(0.9);
  add(["maul", "coil"], [0, 26, 0], { d: 0.6, gap: 0.15 }); add("spares", [0, 26, 0], { d: 0.6, gap: 0.15 }); add("marker", [0, 0, 12], { d: 0.5 }); rest(1);
  const total = t;

  // painting order: ground, far frame, trough, the middle, near frame, then what stands in front
  const put = (items, layer) => { for (const it of items) list.push({ ...it, layer }); };
  put(F.ground(), "ground"); put(F.side(-1).filter((i) => i.name !== "far.axleEnd"), "far"); put(F.trough(), "trough");
  const middle = T.ordered(T.movers({ ...pose, list: true }));
  for (const it of middle) {
    if (it.name.startsWith("axle")) { list.push({ ...it, live: "axle" }); continue; }
    if (it.name === "beam") {
      const grow = (p, g) => [[-3, -g], [3, -g], [3, g], [-3, g]].map(([m, n]) => [p[0] + u[0] * m - u[2] * n, p[1] + u[2] * m + u[0] * n]);
      for (const p of it.parts) {
        const n = ["hoop", "whipping"].includes(p.name) ? p.name + p.s : p.name, c = [u[0] * p.s, T.AX + u[2] * p.s];
        const body = n === "arm" || n === "butt";
        list.push({ name: n, inBeam: true, svg: p.svg, poly: body ? it.poly : grow(c, 5), y0: n === "cheek" || n === "pin" ? T.BEAM_Y : it.y0, y1: n === "cheek" ? 4.4 : n === "pin" ? 11.4 : it.y1 });
      }
      continue;
    }
    list.push(it.name === "hook" ? { ...it, poly: T.hookItems(0.75)[0].poly } : it);   // it arrives open
  }
  put(F.side(1).filter((i) => i.name !== "near.axleEnd"), "near"); put(F.tools(), "front"); put(F.stones(), "front"); put(F.winch(), "front");
  const rope = T.winchRope(T.REST_AT, 0.25);
  list.push({ name: "winchRope", svg: rope[0] + rope[1], poly: T.rect(T.WINCH.x, T.REST_AT[0], 0, 24), y0: 33, y1: 45, loose: true });
  list.push({ name: "wheel", svg: T.wheelSvg(0.4), poly: T.rect(T.WINCH.x - 17, T.WINCH.x + 17, T.WINCH.z - 17, T.WINCH.z + 17), y0: 57.4, y1: 62 });
  list.push({ name: "marker", svg: T.markerSvg(0), poly: T.rect(T.ruleX(0) - 2.6, T.ruleX(0) + 2.6, 0.8, 3.4), y0: 65, y1: 73 });
  for (const it of list) { const p = plan.get(it.name); if (p) Object.assign(it, p); else if (!it.live && it.name !== "cords" && it.name !== "far.washer") throw Error("no place in the plan for " + it.name); }
  const washer = list.find((i) => i.name === "far.washer"); if (washer) Object.assign(washer, { t0: axle.t0 + axle.d * 0.5, d: 0.4, from: [0, 0, 0] });
  return { list, starts, total, lower, axle, fill, hook, cords };
}

export const ease = (u) => { const v = 1 - Math.max(0, Math.min(1, u)); return 1 - v * v * v; };
export const smoother = (u) => { const v = Math.max(0, Math.min(1, u)); return v * v * v * (v * (6 * v - 15) + 10); };
// where a part is at time t: its world offset, or null before it appears
export function placeAt(part, t, lower) {
  if (t < part.t0) return null;
  const e = 1 - ease((t - part.t0) / part.d), lift = part.ride === "beam" ? LIFT * (1 - smoother((t - lower.t0) / lower.d)) : 0;
  return [part.from[0] * e, part.from[1] * e, part.from[2] * e + lift];
}
