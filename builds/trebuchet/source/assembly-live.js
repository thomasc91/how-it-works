{ // Fig 2: the same machine put together, driven by one clock you can drag
  const T2 = makeParts(k, G, P2, MODEL, "as"), { ease, smoother, placeAt, LIFT } = ASM, A = ASSEMBLY;
  const stage2 = $(".as-stage"), svg2 = stage2.querySelector("svg"), read2 = stage2.closest(".iso-plate").querySelector("[data-readout]");
  const bar = $("#as-time"), play = $("#as-play"), stepsEl = [...document.querySelectorAll("[data-build]")];
  const els = new Map([...svg2.querySelectorAll("[data-p]")].map((el) => [+el.dataset.p, el]));
  const live = (n) => svg2.querySelector(`[data-live="${n}"]`);
  const gHook = els.get(A.parts.findIndex((p) => p.name === "hook")), gBox = els.get(A.parts.findIndex((p) => p.name === "box"));
  const O = T2.at([0, 0, 0]), q0 = START.q, hinge = [-M.short * Math.cos(q0[0]), -M.short * Math.sin(q0[0])];
  let time = 0, going = false, frame2 = 0, last2 = 0, seen = false, met = false, was = -1, stepWas = -1, boxWas = -1, hookWas = -1, axleWas = null, cordWas = -1;

  // the axle is one rod; each gap between the timbers shows the length of it that lies there
  function drawAxle(dy) {
    const from = -27 + dy, to = 35 + dy, w = A.parts.find((p) => p.name === "near.washer"), off = placeAt(w, time, A.lower), wy = off ? 28 + off[1] : 1e3;
    const key = `${dy} ${wy.toFixed(2)}`;                          // the washer slides along the rod after the rod has stopped
    if (key === axleWas) return;
    axleWas = key;
    const piece = (a, b) => {
      const y0 = Math.max(a, from), y1 = Math.min(b, to);
      if (dy === null || y1 - y0 < 0.05) return "";
      return T2.S(G.disc(y0, y1, 4, T2.axleF, P2, { steps: 28 }), { tone: "hi" }) + (y1 === to ? T2.L(G.circleOf(T2.axleF, to, 2.5, P2, 24), { tone: "lo" }) : "");
    };
    live("axle-20").innerHTML = piece(-20, -3.4);
    live("axle4.4").innerHTML = piece(4.4, 8);
    live("axle8").innerHTML = piece(8, 20);
    live("axleOut1").innerHTML = piece(28, Math.min(wy, 400));
    live("axleOut2").innerHTML = wy < 400 ? piece(wy + 1, 400) : "";
  }
  // stones tumble in on the open side of the box while the level climbs
  const DROPS = Array.from({ length: 22 }, (_, i) => ({ x: 8 + ((i * 7) % 4), y: -11 + ((i * 37) % 23), r: 3 + ((i * 5) % 4) * 0.3, at: i / 22 }));
  function drawRocks(u) {
    const g = live("rocks");
    if (u <= 0 || u >= 1) { if (g.firstChild) g.innerHTML = ""; return; }
    const c = [hinge[0] * T2.U, 0, T2.AX + hinge[1] * T2.U - T2.BH0], X = T2.BW - 2, Y = T2.BD - 2;
    const rim = [[c[0] - X, Y, c[2]], [c[0] + X, Y, c[2]], [c[0] + X, -Y, c[2]]].map(T2.at);
    let out = `<clipPath id="as-fall"><path d="${pathOf([...rim, [rim[2][0], -200], [rim[0][0], -200]], true)}"/></clipPath><g clip-path="url(#as-fall)">`;
    const set2 = DROPS.map((d) => ({ d, v: (u * 1.28 - d.at) / 0.28 })).filter(({ v }) => v > 0 && v < 1).map(({ d, v }) => ({ d, p: [c[0] + d.x, d.y, c[2] - 8 + 92 * (1 - v * v)], v })).sort((a, b) => G.dot3(a.p, T2.V) - G.dot3(b.p, T2.V));
    for (const { d, p, v } of set2) out += `<g opacity="${Math.min(1, v * 5).toFixed(2)}" transform="${T2.moveTo(p)}">${T2.rockSvg(d.r)}</g>`;
    g.innerHTML = out + "</g>";
  }
  function paint() {
    A.parts.forEach((p, i) => {
      const el = els.get(i); if (!el) return;
      const off = placeAt(p, time, A.lower);
      if (!off) { if (el.style.display !== "none") el.style.display = "none"; return; }
      el.style.display = "";
      const s = T2.at(off), dx = s[0] - O[0], dz = s[1] - O[1], u = (time - p.t0) / p.d;
      if (Math.abs(dx) + Math.abs(dz) < 0.02) el.removeAttribute("transform"); else el.setAttribute("transform", `translate(${dx.toFixed(2)} ${dz.toFixed(2)})`);
      if (u < 0.35) el.setAttribute("opacity", smooth(0, 0.35, u).toFixed(2)); else el.removeAttribute("opacity");
      el.toggleAttribute("data-on", u < 1.15);
    });
    const x = (time - A.axle.t0) / A.axle.d;
    drawAxle(x <= 0 ? null : A.axle.from * (1 - smoother(x)));
    live("axleOut1").setAttribute("opacity", smooth(0, 0.2, x).toFixed(2));
    const f = clamp((time - A.fill.t0) / A.fill.d, 0, 1), tonnes = mix(0, 5, f);
    if (tonnes !== boxWas) { boxWas = tonnes; gBox.innerHTML = T2.weightItems(hinge, q0[1], tonnes).find((i) => i.name === "box").svg; }
    drawRocks((time - A.fill.t0) / A.fill.d);
    const h = 0.75 * (1 - smoother((time - A.hook.t0) / A.hook.d));
    if (h !== hookWas) { hookWas = h; gHook.innerHTML = T2.hookItems(h)[0].svg; }
    const c = smoother((time - A.cords.t0) / A.cords.d);
    if (c !== cordWas) { cordWas = c; const tip = MODEL.tipOf(q0); live("cords").innerHTML = c > 0 ? T2.loadedSling(T2.W(tip), T2.W(REST), c)[0].svg : ""; }
    let n = 0; while (n + 1 < A.starts.length && time >= A.starts[n + 1] - 0.05) n++;
    const done = time >= A.total - 0.01;
    if (n !== stepWas || done !== paint.done) {
      stepWas = n; paint.done = done;
      stepsEl.forEach((el, i) => { if (i === n && !done) el.setAttribute("aria-current", "step"); else el.removeAttribute("aria-current"); el.toggleAttribute("data-built", i < n || done); });
      read2.textContent = done ? "ready to fire" : `${n + 1} of ${A.starts.length} · ${A.names[n].toLowerCase()}`;
      bar.setAttribute("aria-valuetext", read2.textContent);
    }
    if (document.activeElement !== bar || going) bar.value = time;
  }
  const label = () => { play.textContent = going ? "Pause" : time >= A.total - 0.01 ? "Build again" : time > 0.01 ? "Continue" : "Build"; };
  function tick2(stamp) {
    const dt = last2 ? Math.min((stamp - last2) / 1000, 1 / 30) : 1 / 60;
    last2 = stamp; frame2 = 0;
    if (!going) return;
    time = Math.min(A.total, time + dt * 1.25); paint();
    if (time >= A.total) { going = false; label(); return; }
    if (seen) frame2 = requestAnimationFrame(tick2); else last2 = 0;
  }
  const run2 = () => { if (!frame2 && seen && going) { last2 = 0; frame2 = requestAnimationFrame(tick2); } };
  const jump = (to) => { time = clamp(to, 0, A.total); paint(); label(); };
  function toggle() {
    met = true;
    if (still.matches) { const n = A.starts.findIndex((s, i) => i > 0 && s > time + 0.07); going = false; jump(time >= A.total - 0.01 ? A.starts[1] - 0.06 : n < 0 ? A.total : A.starts[n] - 0.06); return; }
    going = !going; if (going && time >= A.total - 0.01) time = 0;
    label(); run2();
  }
  play.addEventListener("click", toggle);
  stage2.addEventListener("click", toggle);
  stage2.addEventListener("keydown", (ev) => {
    if (ev.key === " " || ev.key === "Enter") { ev.preventDefault(); if (!ev.repeat) toggle(); }
    else if (ev.key === "ArrowRight" || ev.key === "ArrowLeft") { ev.preventDefault(); met = true; going = false; jump(time + (ev.key === "ArrowRight" ? 0.5 : -0.5)); }
  });
  bar.max = A.total; bar.addEventListener("input", () => { met = true; going = false; jump(+bar.value); });
  stepsEl.forEach((el, i) => el.querySelector("button").addEventListener("click", () => {
    met = true;
    if (still.matches) { going = false; jump((A.starts[i + 1] ?? A.total + 0.06) - 0.06); return; }
    time = A.starts[i]; going = true; paint(); label(); run2();
  }));
  new IntersectionObserver((list) => {
    const e = list[list.length - 1]; seen = e.isIntersecting;
    if (seen && e.intersectionRatio > 0.45 && !met && !still.matches) { met = true; time = 0; going = true; paint(); label(); }
    run2();
  }, { threshold: [0, 0.5] }).observe(stage2);
  time = A.total; paint(); label();                               // shown finished until it is scrolled into view
}
