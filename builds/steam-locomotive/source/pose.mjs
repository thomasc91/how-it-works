// Where every moving part is drawn, for one instant. Shared by the build (the still frame)
// and the page (every frame). Parts are built once at a canonical place; this returns the
// transform that carries each one to where the model puts it.
// Plane-local transforms are in world units (U per metre) in an (x, z) plane, z up.

export function makePose(M, P, translateAlong, U, extra) {
  const L = M.LOCO;
  const f = (v) => Math.round(v * 1000) / 1000;
  const deg = (r) => f((r * 180) / Math.PI);
  const tr = (dx, dz) => translateAlong(P, [dx * U, 0, dz * U]);
  const rotAbout = (angle, [cx, cz]) => `rotate(${deg(angle)} ${f(cx * U)} ${f(cz * U)})`;
  const place = ([x, z], angle) => `translate(${f(x * U)} ${f(z * U)}) rotate(${deg(angle)})`;
  const ang = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
  // A flat bar from a to b, half width w, as a local path.
  const bar = (a, b, w) => {
    const t = ang(a, b);
    const n = [-Math.sin(t) * w, Math.cos(t) * w];
    const p = [[a[0] + n[0], a[1] + n[1]], [b[0] + n[0], b[1] + n[1]], [b[0] - n[0], b[1] - n[1]], [a[0] - n[0], a[1] - n[1]]];
    return `M${p.map(([x, z]) => `${f(x * U)} ${f(z * U)}`).join("L")}Z`;
  };
  const crank0 = (ax) => [ax + L.crank, L.axleZ];
  const X0 = M.crossheadX(0);
  const E0 = M.returnPin(0);
  const FOOT0 = [L.trunnion[0], L.trunnion[1] - L.linkFoot];
  const M0 = [L.spindleX, L.spindleZ - L.leverA];
  const B0 = [L.spindleX, L.spindleZ - L.leverA - L.leverB];
  const T0 = M.valveMid();
  const W = extra.weighshaft; // { at: [x, z], arm, lift }

  // st: { th, thTender, g (gear solution), gear (-1..1), reg (0..1) }
  return function pose(st) {
    const { th, g } = st;
    const out = [];
    const set = (id, value, attr = "transform") => out.push([id, attr, value]);
    const spin = -th; // wheel faces turn by -th (crank at (cos th, -sin th))
    L.axles.forEach((ax, i) => {
      set(`spk${i}`, rotAbout(spin, [ax, L.axleZ]));
      set(`fspk${i}`, rotAbout(spin, [ax, L.axleZ]));
      const c = M.crankpin(ax, th);
      const c0 = crank0(ax);
      set(`cboss${i}`, tr(c[0] - c0[0], c[1] - c0[1]));
    });
    const c = M.crankpin(L.axles[L.main], th);
    const c0 = crank0(L.axles[L.main]);
    set("crod", tr(c[0] - c0[0], c[1] - c0[1]));
    set("big", tr(c[0] - c0[0], c[1] - c0[1]));
    const X = [g.xc, L.axleZ];
    set("conrod", place(X, ang(X, c)));
    set("small", tr(g.xc - X0, 0));
    set("xhead", tr(g.xc - X0, 0));
    set("retcrank", rotAbout(spin, [L.axles[L.main], L.axleZ]));
    set("retpin", tr(g.E[0] - E0[0], g.E[1] - E0[1]));
    set("eccrod", place(g.E, ang(g.E, g.foot)));
    set("foot", tr(g.foot[0] - FOOT0[0], g.foot[1] - FOOT0[1]));
    set("link", rotAbout(g.phi, L.trunnion));
    set("die", place(g.die, g.phi));
    set("radrod", place(g.die, ang(g.die, g.M)));
    set("mpin", tr(g.M[0] - M0[0], g.M[1] - M0[1]));
    set("lever", place(g.T, ang(g.T, g.B)));
    set("bpin", tr(g.B[0] - B0[0], g.B[1] - B0[1]));
    set("union", place(g.U, ang(g.U, g.B)));
    set("valve", tr(g.xT - T0, 0));
    // Lifting link from the weighshaft arm to the radius rod, a little ahead of the die.
    const armAngle = W.rest + st.gear * W.swing;
    const tip = [W.at[0] + W.arm * Math.cos(armAngle), W.at[1] + W.arm * Math.sin(armAngle)];
    const along = ang(g.die, g.M);
    const hold = [g.die[0] + W.lift * Math.cos(along), g.die[1] + W.lift * Math.sin(along)];
    set("warm", rotAbout(st.gear * W.swing, W.at));
    set("lift", bar(tip, hold, 0.026), "d");
    set("liftpin", tr(tip[0] - W.tip0[0], tip[1] - W.tip0[1]));
    set("holdpin", tr(hold[0] - W.hold0[0], hold[1] - W.hold0[1]));
    set("reach", tr(st.gear * W.reach, 0));
    set("revlever", rotAbout(-st.gear * 0.32, extra.lever));
    set("reghandle", `rotate(${deg(st.reg * 1.1)} ${f(extra.regulator[0] * U)} ${f(extra.regulator[1] * U)})`);
    if (st.thTender !== undefined) for (let i = 0; i < 3; i++) {
      set(`tspk${i}`, rotAbout(-st.thTender, [extra.tenderAxles[i], extra.tenderZ]));
      set(`tfspk${i}`, rotAbout(-st.thTender, [extra.tenderAxles[i], extra.tenderZ]));
    }
    return out;
  };
}
