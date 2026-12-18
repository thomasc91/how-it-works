{ // Fig 3: the parts fall into place. `time` runs on the build's own clock; the Build time slider sets how fast that clock goes
  const { fallAt, HEIGHT } = DROPFN, T3 = makeDeck(k, G, P3, MODEL), F3 = makeFixed(k, G, P3, T3, MODEL, "dr"), A3 = T3.armParts(MODEL.REST), Z = T3.Z;
  const s3 = $(".dr-stage"), read3 = s3.closest(".iso-plate").querySelector("[data-readout]"), play = $("#dr-play"), secs = $("#dr-secs"), pos = $("#dr-time"), stages = [...document.querySelectorAll("[data-stage]")];
  const el = new Map([...s3.querySelectorAll("[data-d]")].map((e) => [e.dataset.d, e])), slot = (n) => s3.querySelector(`[data-slot="${n}"]`), part = new Map(DROPS.parts.map((p) => [p.name, p]));
  const END = DROPS.total, gSpin3 = s3.querySelector("[data-spin]"), gHalo = s3.querySelector("[data-halo]"), memo = {};
  let time = END, going = false, seen = false, met = false, frame3 = 0, last3 = 0, spin = 0, rpm3 = 0, took = 4;
  const once = (key, v, f) => { if (memo[key] !== v) { memo[key] = v; f(v); } };
  const show = (e, on) => { const d = on ? "" : "none"; if (e.style.display !== d) e.style.display = d; };
  const place = (e, v, alpha) => { const [x, y] = T3.shift(v), t = Math.abs(x) + Math.abs(y) < 0.02 ? "" : `translate(${x.toFixed(2)} ${y.toFixed(2)})`; if (e.getAttribute("transform") !== t) e.setAttribute("transform", t); if (alpha < 1) e.setAttribute("opacity", alpha.toFixed(2)); else e.removeAttribute("opacity"); };
  // [height above home, opacity, still behind the stub by] for a part at this moment, or null before it lets go
  function at3(name) {
    const p = part.get(name), u = time - p.t0;
    if (u <= 0) return null;
    return { h: fallAt(u), alpha: smooth(0, 0.12, u), back: p.slide ? 1 - smooth(0.5, 0.82, u) : 0 };
  }
  function paint3() {
    for (const [name, e] of el) {
      const s = at3(name); show(e, !!s); if (!s) continue;
      const p = part.get(name), v = p.slide ? [p.slide[0] * s.back, p.slide[1] * s.back, s.h] : [0, 0, s.h];
      place(e, v, s.alpha);
    }
    const pl = at3("plinth"); gHalo.setAttribute("opacity", pl ? smooth(HEIGHT, 0, pl.h).toFixed(2) : "0");
    // the spindle rises through the platter, the mat and the record as each one drops over it
    const plat = at3("platter"), mat = at3("mat"), rec = at3("record"), pin = (n, under, over) => { const on = under && (!over || over.h > 0.01 || true), g = slot(n); show(g, !!on); return g; };
    const g0 = pin("pin0", plat), g1 = pin("pin1", mat), g2 = pin("pin2", rec);
    if (plat) { once("pin0", Z.platter1, () => { g0.innerHTML = F3.spindle(Z.platter1); }); place(g0, [0, 0, plat.h], plat.alpha); }
    if (mat) once("pin1", (Z.mat + mat.h).toFixed(1), (z) => { g1.innerHTML = F3.spindle(+z); });
    if (rec) once("pin2", (Z.record + rec.h).toFixed(1), (z) => { g2.innerHTML = F3.spindle(+z); });
    // the belt: its far side is in front of the platter while it is above it, and behind once it has dropped round the rim
    const b = at3("belt"), above = b && b.h > 9.4;
    for (const [n, on] of [["beltBack", b && !above], ["beltOver", above], ["beltFront", b]]) { const g = slot(n); show(g, !!on); if (on) place(g, [0, 0, b.h], b.alpha); }
    // the stub shows up to the front of the counterweight, which threads on from behind
    const tube = at3("tube"), w = at3("weight"), gs = slot("stub"), gt = slot("tail"), o = w ? w.back * 24 : 24;
    show(gs, !!tube); show(gt, !!w && o < 17);
    if (tube) { once("stub", o.toFixed(1), () => { gs.innerHTML = A3.stub(o); }); place(gs, [0, 0, tube.h], tube.alpha); }
    let n = 0; while (n + 1 < DROPS.starts.length && time >= DROPS.starts[n + 1]) n++;
    const done = time >= END - 0.001, name = done ? "" : DROPS.names[n];
    once("stage", name, () => stages.forEach((e, i) => (i === n && !done ? e.setAttribute("aria-current", "step") : e.removeAttribute("aria-current"))));
    read3.textContent = done ? "finished" : `${name.toLowerCase()} · ${((time / END) * took).toFixed(1)} of ${took.toFixed(1)} s`;
    $("#dr-time-out").textContent = `${((time / END) * took).toFixed(1)} s`;
    if (document.activeElement !== pos || going) pos.value = time / END;
  }
  const label = () => { play.textContent = going ? "Pause" : time >= END - 0.001 ? "Build" : time > 0.01 ? "Continue" : "Build"; };
  function tick3(stamp) {
    const dt = last3 ? Math.min((stamp - last3) / 1000, 1 / 20) : 1 / 60;
    last3 = stamp; frame3 = 0;
    if (going) { time = Math.min(END, time + (dt * END) / took); paint3(); if (time >= END) { going = false; label(); } }
    const full = time >= END;                                     // once it is built the record starts to turn
    rpm3 = full ? rpm3 + (MODEL.LP - rpm3) * (1 - Math.exp(-dt / 0.45)) : 0;
    if (full) { const a = (rpm3 / 60) * 2 * Math.PI * dt; spin += a; gSpin3.setAttribute("transform", `rotate(${(((spin * 180) / Math.PI) % 360).toFixed(2)})`); const f = T3.belt(MODEL.LP, 60 + spin * R.platter * R.U); slot("beltFront").innerHTML = f.front; memo.turned = true; }
    else if (memo.turned) { memo.turned = false; spin = 0; gSpin3.setAttribute("transform", "rotate(0)"); slot("beltFront").innerHTML = T3.belt(MODEL.LP, 60).front; }
    if (seen && (going || full) && !still.matches) frame3 = requestAnimationFrame(tick3); else last3 = 0;
  }
  const run3 = () => { if (!frame3 && seen && !still.matches) { last3 = 0; frame3 = requestAnimationFrame(tick3); } };
  const jump = (t) => { going = false; time = clamp(t, 0, END); paint3(); label(); run3(); };
  function build() {
    met = true;
    if (still.matches) { const n = DROPS.starts.findIndex((s, i) => i > 0 && s > time + 0.02); jump(time >= END - 0.001 ? DROPS.starts[1] : n < 0 ? END : DROPS.starts[n]); return; }
    going = !going; if (going && time >= END - 0.001) time = 0;
    if (going) paint3(); label(); run3();
  }
  play.addEventListener("click", build); s3.addEventListener("click", build);
  s3.addEventListener("keydown", (ev) => {
    if (ev.key === " " || ev.key === "Enter") { ev.preventDefault(); if (!ev.repeat) build(); }
    else if (ev.key === "ArrowRight" || ev.key === "ArrowLeft") { ev.preventDefault(); met = true; jump(time + (ev.key === "ArrowRight" ? 0.1 : -0.1)); }
  });
  const setTook = () => { took = +secs.value; $("#dr-secs-out").textContent = `${took.toFixed(1)} s`; paint3(); };
  secs.addEventListener("input", setTook);
  pos.addEventListener("input", () => { met = true; jump(+pos.value * END); });
  stages.forEach((e, i) => e.querySelector("button").addEventListener("click", () => { met = true; if (still.matches) { jump(DROPS.starts[i + 1] ?? END); return; } time = DROPS.starts[i]; going = true; paint3(); label(); run3(); }));
  new IntersectionObserver((l) => {
    const e = l[l.length - 1]; seen = e.isIntersecting;
    if (seen && e.intersectionRatio > 0.45 && !met && !still.matches) { met = true; time = 0; going = true; paint3(); label(); }
    run3();
  }, { threshold: [0, 0.5] }).observe(s3);
  setTook(); label();
}
