/* Value-station orbit walkthrough, deliberately subtle: the calculator
   above stays the source of truth and this layer only reads the rendered
   result text, never writes app state. Procedural canvas rings plus real
   DOM hotspot buttons, so every station is keyboard reachable and every
   value is mirrored in the panel and the plain-text list below it
   (accessible fallback). No libraries, external file only (live CSP is
   script-src 'self'). Calm mode, prefers-reduced-motion and low-power
   signals stop all animation and flatten the stage, while every station
   and control keeps working. */
export const STATIONS = [
  { id: "overview", label: "Overview", icon: "◎", angle: null, source: "verdictTitle",
    tagline: "The verdict first",
    blurb: "One verdict from your own assumptions. Change any number in the calculator and every station here follows the same computed result." },
  { id: "adopters", label: "Adopters", icon: "◐", angle: 0, source: "sAdopters",
    tagline: "Who actually uses it",
    blurb: "Monthly active users times expected adoption. Adoption is usually the assumption that decides the case, so test it first." },
  { id: "benefit", label: "Monthly benefit", icon: "▲", angle: 72, source: "sBenefit",
    tagline: "Confidence-adjusted value",
    blurb: "Adopters times value per adopter, already haircut by your confidence percentage. Time saved and revenue uplift both count here." },
  { id: "cost", label: "Running cost", icon: "●", angle: 144, source: "sRunCost",
    tagline: "AI, infra and maintenance",
    blurb: "The monthly cost that never goes away while the feature lives. Benefit has to clear this before payback even starts." },
  { id: "payback", label: "Payback", icon: "◆", angle: 216, source: "sPayback",
    tagline: "When the build cost returns",
    blurb: "Build cost divided by monthly net. If net is zero or negative this honestly reads Never, and with no build cost it reads Immediate." },
  { id: "roi", label: "Year-1 ROI", icon: "★", angle: 288, source: "sRoi",
    tagline: "Return against Year-1 cost",
    blurb: "Twelve months of benefit against build plus twelve months of running cost. With no cost base at all, no percentage is shown." },
];
export const DEFAULT_VIEW = { yaw: -18, pitch: 52, zoom: 1 };
export function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, Number.isFinite(n) ? n : lo)); }
export function nextIndex(i, dir, total) { return ((i + dir) % total + total) % total; }
export function targetYaw(angle) { return angle === null ? 0 : angle - 90; }
export function shortestTurn(from, to) {
  const d = ((to - from) % 360 + 540) % 360 - 180;
  return d === -180 ? 180 : d;
}
export function projectPoint(p, view, stage) {
  const yaw = (view.yaw * Math.PI) / 180, pitch = (view.pitch * Math.PI) / 180;
  const x1 = p.x * Math.cos(yaw) + p.z * Math.sin(yaw);
  const z1 = -p.x * Math.sin(yaw) + p.z * Math.cos(yaw);
  const depth = z1 * Math.cos(pitch) + p.y * Math.sin(pitch);
  const focal = 3.2;
  const persp = focal / (focal - depth * 0.55);
  const r = Math.min(stage.w * 0.32, stage.h * 0.42) * view.zoom * persp;
  return {
    x: stage.w / 2 + x1 * r,
    y: stage.h * 0.54 + (z1 * Math.sin(pitch) - p.y * Math.cos(pitch)) * r,
    depth,
    scale: clamp(0.92 + depth * 0.22, 0.92, 1.3) * clamp(view.zoom, 0.92, 1.25),
  };
}
export function stationPoint(station) {
  if (station.angle === null) return { x: 0, y: 0.2, z: 0 };
  const a = (station.angle * Math.PI) / 180;
  return { x: Math.cos(a), y: 0.08, z: Math.sin(a) };
}

if (typeof document !== "undefined") {
  const stage = document.getElementById("walkStage");
  if (stage) init(stage);
}

function init(stage) {
  const $ = (id) => document.getElementById(id);
  const canvas = $("walkCanvas");
  const ctx = canvas && canvas.getContext ? canvas.getContext("2d") : null;
  const hotspots = {};
  STATIONS.forEach((s) => { hotspots[s.id] = stage.querySelector('[data-station="' + s.id + '"]'); });
  const els = {
    title: $("walkPanelTitle"), tagline: $("walkPanelTag"), metric: $("walkMetric"),
    blurb: $("walkBlurb"), progress: $("walkProgress"), bar: $("walkBarFill"),
    live: $("walkLive"), prev: $("walkPrev"), next: $("walkNext"), tour: $("walkTour"),
    zoomIn: $("walkZoomIn"), zoomOut: $("walkZoomOut"), reset: $("walkReset"),
    calm: $("walkCalm"), minimap: $("walkMinimap"), calmNote: $("walkCalmNote"),
  };
  const view = { ...DEFAULT_VIEW };
  let current = 0;
  const visited = { overview: true };
  let calm = false;
  try {
    const conn = navigator.connection;
    calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !!(conn && conn.saveData) ||
      (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) ||
      (navigator.deviceMemory && navigator.deviceMemory <= 2);
  } catch (e) { /* capability checks are best-effort only */ }

  function liveValue(station) {
    const el = $(station.source);
    const text = el ? el.textContent.trim() : "";
    return text && text !== "—" ? text : "Not computed yet";
  }
  function stageSize() { return { w: stage.clientWidth || 320, h: stage.clientHeight || 320 }; }
  function cssVar(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }

  function drawScenery() {
    if (!ctx) return;
    const size = stageSize(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(size.w * dpr) || canvas.height !== Math.round(size.h * dpr)) {
      canvas.width = Math.round(size.w * dpr); canvas.height = Math.round(size.h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size.w, size.h);
    const ring = cssVar("--line") || "#888";
    const accent = cssVar("--accent") || "#0a7";
    [0.45, 0.72, 1].forEach((radius, ri) => {
      ctx.strokeStyle = ring; ctx.globalAlpha = ri === 2 ? 0.9 : 0.5;
      ctx.lineWidth = ri === 2 ? 2 : 1.25;
      ctx.setLineDash(ri === 1 ? [5, 6] : []);
      ctx.beginPath();
      for (let step = 0; step <= 56; step++) {
        const a = (step / 56) * Math.PI * 2;
        const p = projectPoint({ x: Math.cos(a) * radius, y: 0, z: Math.sin(a) * radius }, view, size);
        if (step === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    });
    ctx.setLineDash([]); ctx.globalAlpha = 0.55; ctx.strokeStyle = accent; ctx.lineWidth = 1.25;
    const core = projectPoint({ x: 0, y: 0, z: 0 }, view, size);
    STATIONS.slice(1).forEach((s) => {
      const a = (s.angle * Math.PI) / 180;
      const p = projectPoint({ x: Math.cos(a), y: 0, z: Math.sin(a) }, view, size);
      ctx.beginPath(); ctx.moveTo(core.x, core.y); ctx.lineTo(p.x, p.y); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(p.x, p.y, 30 * p.scale, 9 * p.scale, 0, 0, 6.284); ctx.stroke();
    });
    ctx.globalAlpha = 1;
  }

  function render() {
    const size = stageSize();
    drawScenery();
    STATIONS.forEach((s) => {
      const el = hotspots[s.id]; if (!el) return;
      const p = projectPoint(stationPoint(s), view, size);
      el.style.left = p.x.toFixed(1) + "px";
      el.style.top = p.y.toFixed(1) + "px";
      el.style.transform = "translate(-50%,-100%)" + (calm ? "" : " scale(" + p.scale.toFixed(3) + ")");
      el.style.zIndex = String(10 + Math.round((p.depth + 1) * 10));
      el.classList.toggle("is-active", STATIONS[current].id === s.id);
      el.setAttribute("aria-pressed", String(STATIONS[current].id === s.id));
    });
    stage.dataset.yaw = String(Math.round(view.yaw));
    stage.dataset.pitch = String(Math.round(view.pitch));
    stage.dataset.zoom = view.zoom.toFixed(2);
    stage.dataset.station = STATIONS[current].id;
  }
  let rafQueued = false;
  function queueRender() {
    if (rafQueued) return; rafQueued = true;
    requestAnimationFrame(() => { rafQueued = false; render(); });
  }

  function syncPanel(announce) {
    const s = STATIONS[current];
    if (els.title) els.title.textContent = s.icon + " " + s.label;
    if (els.tagline) els.tagline.textContent = s.tagline;
    if (els.metric) els.metric.textContent = liveValue(s);
    if (els.blurb) els.blurb.textContent = s.blurb;
    const explored = STATIONS.filter((st) => visited[st.id]).length;
    if (els.progress) {
      els.progress.textContent = "Station " + (current + 1) + " of " + STATIONS.length +
        " · Explored " + explored + " of " + STATIONS.length +
        (explored === STATIONS.length ? " · Orbit fully explored" : "");
    }
    if (els.bar) els.bar.style.width = (explored / STATIONS.length) * 100 + "%";
    STATIONS.forEach((st) => {
      const chip = hotspots[st.id] && hotspots[st.id].querySelector(".walk-value");
      if (chip) chip.textContent = liveValue(st);
      const fallback = document.querySelector('[data-fallback="' + st.id + '"]');
      if (fallback) fallback.textContent = liveValue(st);
      const dot = els.minimap && els.minimap.querySelector('[data-map="' + st.id + '"]');
      if (dot) {
        dot.classList.toggle("is-active", st.id === s.id);
        dot.classList.toggle("is-visited", !!visited[st.id]);
        dot.setAttribute("aria-label", "Go to " + st.label + " station" + (visited[st.id] ? ", explored" : ""));
      }
    });
    if (announce && els.live) els.live.textContent = s.label + ". " + liveValue(s) + ". " + s.blurb;
  }

  let tween = null;
  function animateView(to, done) {
    if (tween) cancelAnimationFrame(tween);
    if (calm) { Object.assign(view, to); render(); if (done) done(); return; }
    const from = { ...view };
    let start = null;
    const duration = 620;
    function frame(ts) {
      if (!start) start = ts;
      const t = clamp((ts - start) / duration, 0, 1);
      const ease = 1 - Math.pow(1 - t, 3);
      ["yaw", "pitch", "zoom"].forEach((k) => { view[k] = from[k] + (to[k] - from[k]) * ease; });
      render();
      if (t < 1) tween = requestAnimationFrame(frame);
      else { tween = null; if (done) done(); }
    }
    tween = requestAnimationFrame(frame);
  }
  function goToStation(index, opts) {
    opts = opts || {};
    current = nextIndex(index, 0, STATIONS.length);
    const s = STATIONS[current];
    visited[s.id] = true;
    const toYaw = view.yaw + shortestTurn(view.yaw, targetYaw(s.angle));
    animateView({ yaw: s.angle === null ? view.yaw : toYaw, pitch: 52, zoom: s.angle === null ? 1.2 : 1.14 });
    syncPanel(opts.announce !== false);
    render();
    if (opts.focus && hotspots[s.id]) hotspots[s.id].focus({ preventScroll: true });
  }
  function resetView() {
    animateView({ ...DEFAULT_VIEW });
    if (els.live) els.live.textContent = "View reset. Drag to orbit, or use Next station for the guided tour.";
  }
  function zoomBy(factor) { view.zoom = clamp(view.zoom * factor, 0.65, 2.2); queueRender(); }

  const pointers = new Map();
  let dragMoved = 0, dragEndedAt = 0, lastPinch = 0;
  stage.addEventListener("pointerdown", (e) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    dragMoved = 0; lastPinch = 0;
    if (tween) { cancelAnimationFrame(tween); tween = null; }
  });
  window.addEventListener("pointermove", (e) => {
    if (!pointers.has(e.pointerId)) return;
    const prev = pointers.get(e.pointerId);
    const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const pts = Array.from(pointers.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (lastPinch > 0) zoomBy(dist / lastPinch);
      lastPinch = dist; dragMoved += Math.abs(dx) + Math.abs(dy);
      queueRender(); return;
    }
    if (pointers.size !== 1) return;
    dragMoved += Math.abs(dx) + Math.abs(dy);
    view.yaw += dx * 0.35;
    view.pitch = clamp(view.pitch + dy * 0.22, 24, 72);
    queueRender();
  });
  function endPointer(e) {
    pointers.delete(e.pointerId);
    if (pointers.size === 0) dragEndedAt = Date.now();
    if (pointers.size < 2) lastPinch = 0;
  }
  window.addEventListener("pointerup", endPointer);
  window.addEventListener("pointercancel", endPointer);
  stage.addEventListener("wheel", (e) => { e.preventDefault(); zoomBy(Math.exp(-e.deltaY * 0.0014)); }, { passive: false });
  stage.addEventListener("click", (e) => {
    if (dragMoved > 7 && Date.now() - dragEndedAt < 350) { e.preventDefault(); e.stopPropagation(); }
    dragMoved = 0;
  }, true);

  STATIONS.forEach((s, i) => {
    if (hotspots[s.id]) hotspots[s.id].addEventListener("click", () => goToStation(i));
    const dot = els.minimap && els.minimap.querySelector('[data-map="' + s.id + '"]');
    if (dot) dot.addEventListener("click", () => goToStation(i));
  });
  if (els.prev) els.prev.addEventListener("click", () => goToStation(current - 1));
  if (els.next) els.next.addEventListener("click", () => goToStation(current + 1));
  if (els.tour) els.tour.addEventListener("click", () => goToStation(0));
  if (els.zoomIn) els.zoomIn.addEventListener("click", () => zoomBy(1.22));
  if (els.zoomOut) els.zoomOut.addEventListener("click", () => zoomBy(1 / 1.22));
  if (els.reset) els.reset.addEventListener("click", resetView);

  function applyCalm() {
    stage.classList.toggle("walk-calm", calm);
    if (els.calm) {
      els.calm.setAttribute("aria-pressed", String(calm));
      els.calm.textContent = calm ? "Calm mode on" : "Calm mode";
    }
    if (els.calmNote) {
      els.calmNote.textContent = calm
        ? "Calm mode: animation is off and the stage is flat. Every station, control and value still works."
        : "";
    }
    render();
  }
  if (els.calm) els.calm.addEventListener("click", () => { calm = !calm; applyCalm(); });

  stage.addEventListener("keydown", (e) => {
    const key = e.key.toLowerCase();
    const next = ["arrowright", "arrowdown", "d", "s"].includes(key);
    const prev = ["arrowleft", "arrowup", "a", "w"].includes(key);
    if (next || prev) { e.preventDefault(); goToStation(current + (next ? 1 : -1), { focus: true }); }
    else if (key === "+" || key === "=") { e.preventDefault(); zoomBy(1.22); }
    else if (key === "-" || key === "_") { e.preventDefault(); zoomBy(1 / 1.22); }
    else if (key === "0") { e.preventDefault(); resetView(); }
    else if (key === "home") { e.preventDefault(); goToStation(0, { focus: true }); }
    else if (key === "end") { e.preventDefault(); goToStation(STATIONS.length - 1, { focus: true }); }
  });

  if ("MutationObserver" in window) {
    const results = document.getElementById("calculator");
    if (results) new MutationObserver(() => { syncPanel(false); queueRender(); })
      .observe(results, { childList: true, subtree: true, characterData: true });
    new MutationObserver(() => { syncPanel(false); queueRender(); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  }
  if ("ResizeObserver" in window) new ResizeObserver(queueRender).observe(stage);
  window.addEventListener("resize", queueRender);

  applyCalm();
  syncPanel(false);
  render();
}
