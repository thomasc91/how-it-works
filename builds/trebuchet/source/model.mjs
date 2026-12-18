// Counterweight trebuchet in its plane of swing. SI units; origin at the axle, x forward (the throw), z up.
// q = [beam, hanger, sling]: directions (radians, anticlockwise from +x) of the long arm, of the hanger
// from the short arm's hinge, and of the sling from the beam tip.
export const M = {
  g: 9.81, long: 6.2, short: 1.55, hang: 2.3, sling: 4.6, H: 5.8,
  trough: 0.62, stone: 60, rStone: 0.179, beam: 520, box: 350,
  grip: 20, dragK: 0.5 * 1.225 * 0.47 * Math.PI * 0.179 * 0.179,
};
M.cg = 1.95; // beam's centre of mass, along the long arm
M.I = (M.beam * 7.75 * 7.75) / 12 + M.beam * M.cg * M.cg;
const RAD = Math.PI / 180;
export const releaseLag = (pin) => (90 - M.grip - pin) * RAD; // sling-to-beam angle at which the ring slides off

export function cocked() {
  const floor = -M.H + M.trough;
  const beam = Math.PI + Math.asin((M.H - 0.95) / M.long);
  const tz = M.long * Math.sin(beam);
  return { t: 0, phase: "cocked", q: [beam, -Math.PI / 2, Math.asin((floor - tz) / M.sling) + 2 * Math.PI], w: [0, 0, 0], floor };
}
function solve(A, b) {
  const n = b.length;
  const m = A.map((row, i) => [...row, b[i]]);
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(m[r][i]) > Math.abs(m[p][i])) p = r;
    [m[i], m[p]] = [m[p], m[i]];
    for (let r = 0; r < n; r++) if (r !== i) {
      const f = m[r][i] / m[i][i];
      for (let c = i; c <= n; c++) m[r][c] -= f * m[i][c];
    }
  }
  return m.map((row, i) => row[n] / row[i]);
}
// Accelerations. `mode`: "trough" (stone slides on the trough), "swing" (stone in the air, in the sling), "free".
export function accel(q, w, mass, mode) {
  const [a, h, s] = q;
  const W = mass + M.box;
  const m = mode === "free" ? 0 : M.stone;
  const ch = Math.cos(a - h), sh = Math.sin(a - h), cs = Math.cos(a - s), ss = Math.sin(a - s);
  const A1 = -W * M.short * M.hang, A2 = m * M.long * M.sling;
  const Ibox = W * 0.42; // the box turns with its hanger
  const rub = mode === "free" ? 2600 : 260, rubH = mode === "free" ? 2200 : 260;
  const A = [
    [M.I + W * M.short ** 2 + m * M.long ** 2, A1 * ch, A2 * cs],
    [A1 * ch, W * M.hang ** 2 + Ibox, 0],
    [A2 * cs, 0, m ? m * M.sling ** 2 : 1],
  ];
  const b = [
    -A1 * sh * w[1] ** 2 - A2 * ss * w[2] ** 2 - M.g * Math.cos(a) * (M.beam * M.cg - W * M.short + m * M.long) - rub * w[0] - rubH * (w[0] - w[1]),
    A1 * sh * w[0] ** 2 - W * M.g * M.hang * Math.cos(h) - rubH * (w[1] - w[0]),
    m ? A2 * ss * w[0] ** 2 - m * M.g * M.sling * Math.cos(s) : 0,
  ];
  if (mode !== "trough") return { acc: solve(A, b), push: 0 };
  const c = [M.long * Math.cos(a), 0, M.sling * Math.cos(s)];
  const big = A.map((row, i) => [...row, -c[i]]);
  big.push([...c, 0]);
  const x = solve(big, [...b, M.long * Math.sin(a) * w[0] ** 2 + M.sling * Math.sin(s) * w[2] ** 2]);
  return { acc: x.slice(0, 3), push: x[3] };
}
export function step(S, mass, dt) {
  const mode = S.phase === "cocked" ? "trough" : S.phase;
  const f = (q, w) => accel(q, w, mass, mode).acc;
  const add = (p, k, c) => p.map((v, i) => v + k[i] * c);
  const k1 = f(S.q, S.w), q2 = add(S.q, S.w, dt / 2), w2 = add(S.w, k1, dt / 2);
  const k2 = f(q2, w2), q3 = add(S.q, w2, dt / 2), w3 = add(S.w, k2, dt / 2);
  const k3 = f(q3, w3), q4 = add(S.q, w3, dt), w4 = add(S.w, k3, dt), k4 = f(q4, w4);
  S.q = S.q.map((v, i) => v + (dt / 6) * (S.w[i] + 2 * w2[i] + 2 * w3[i] + w4[i]));
  S.w = S.w.map((v, i) => v + (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
  S.t += dt;
}
export const tipOf = (q) => [M.long * Math.cos(q[0]), M.long * Math.sin(q[0])];
export const hingeOf = (q) => [-M.short * Math.cos(q[0]), -M.short * Math.sin(q[0])];
export const boxOf = (q) => { const h = hingeOf(q); return [h[0] + M.hang * Math.cos(q[1]), h[1] + M.hang * Math.sin(q[1])]; };
export const stoneOf = (q) => { const t = tipOf(q); return [t[0] + M.sling * Math.cos(q[2]), t[1] + M.sling * Math.sin(q[2])]; };
export const stoneV = (q, w) => [-M.long * Math.sin(q[0]) * w[0] - M.sling * Math.sin(q[2]) * w[2], M.long * Math.cos(q[0]) * w[0] + M.sling * Math.cos(q[2]) * w[2]];

// One whole shot, sampled every `every` seconds: the throw, the stone's flight and the machine rocking to rest.
export function shoot(mass, pin, { every = 1 / 240, until = 9 } = {}) {
  const S = cocked();
  const dt = 1 / 2400, stride = Math.round(every / dt);
  const lag = releaseLag(pin);
  const frames = [];
  const out = { mass, pin, frames, every, lift: null, release: null, land: null };
  let ball = null, n = 0;
  const box0 = boxOf(S.q)[1];
  S.phase = "trough";
  while (S.t < until) {
    if (n % stride === 0) frames.push({ t: S.t, q: [...S.q], phase: S.phase, stone: ball ? [...ball.p] : stoneOf(S.q), v: ball ? Math.hypot(...ball.v) : Math.hypot(...stoneV(S.q, S.w)), down: ball ? ball.down : false });
    if (S.phase === "trough" && S.t > 0.01 && accel(S.q, S.w, mass, "trough").push <= 0) { S.phase = "swing"; out.lift = { t: S.t, x: stoneOf(S.q)[0] }; }
    if (S.phase === "swing" && S.q[2] - S.q[0] <= lag) {
      const p = stoneOf(S.q), v = stoneV(S.q, S.w), speed = Math.hypot(...v);
      const fall = box0 - boxOf(S.q)[1];
      out.release = { t: S.t, p, v, speed, angle: Math.atan2(v[1], v[0]) / RAD, beam: S.q[0] / RAD, given: (mass + M.box) * M.g * fall, got: 0.5 * M.stone * speed ** 2 + M.stone * M.g * (p[1] - S.floor), fall };
      ball = { p: [...p], v: [...v], down: false };
      S.phase = "free";
    }
    if (ball && !ball.down) {
      const sp = Math.hypot(...ball.v), k = (M.dragK / M.stone) * sp;
      ball.v[0] -= k * ball.v[0] * dt; ball.v[1] -= (M.g + k * ball.v[1]) * dt;
      ball.p[0] += ball.v[0] * dt; ball.p[1] += ball.v[1] * dt;
      if (ball.p[1] <= -M.H) { ball.down = true; out.land = { t: S.t, x: ball.p[0] }; }
    }
    step(S, mass, dt); n++;
  }
  return out;
}
