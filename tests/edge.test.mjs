import test from "node:test";
import assert from "node:assert/strict";
import { compute, clampInput, clampExplain, fmtPayback, fmtPct, fmtRatio } from "../assets/logic.js";
import { STATIONS, nextIndex, projectPoint, shortestTurn, targetYaw } from "../assets/walkthrough.js";

const base = {
  feature: "Demo", currency: "INR", users: 2000, adoption: 25, hours: 1,
  hourly: 600, uplift: 100, build: 600000, aiCost: 45000, maint: 25000,
  confidence: 80, horizon: 12,
};

test("clamp keeps numbers in 0..1,000,000 and explains adjustments", () => {
  assert.equal(clampInput(2000000), 1000000);
  assert.equal(clampInput(-5), 0);
  assert.equal(clampInput("abc"), 0);
  assert.equal(clampInput(Infinity), 0);
  assert.match(clampExplain(2000000).reason, /cap/);
  assert.match(clampExplain(-1).reason, /below 0/);
  assert.equal(clampExplain(42).clamped, false);
  assert.equal(clampExplain("").clamped, false);
});

test("zero users: zero benefit, payback never, no NaN anywhere", () => {
  const r = compute({ ...base, users: 0 });
  assert.equal(r.adopters, 0);
  assert.equal(r.benefit, 0);
  assert.equal(r.payback, null);
  assert.equal(fmtPayback(r.payback), "Never (net ≤ 0)");
  assert.ok(r.edges.some((e) => /Zero users/.test(e)));
  for (const v of [r.net, r.roi, r.ratio, r.horizonNet]) assert.ok(Number.isFinite(v));
});

test("zero cost: immediate payback, ROI shown as words not Infinity", () => {
  const r = compute({ ...base, build: 0, aiCost: 0, maint: 0 });
  assert.equal(r.payback, 0);
  assert.equal(fmtPayback(r.payback), "Immediate");
  assert.equal(r.roi, null);
  assert.equal(fmtPct(r.roi), "No cost base");
  assert.equal(fmtRatio(r.ratio), "No cost base");
  assert.ok(r.edges.some((e) => /no cost base/i.test(e)));
});

test("negative net gives negative ROI and never payback", () => {
  const r = compute({ ...base, users: 10, adoption: 10 });
  assert.ok(r.net < 0);
  assert.ok(r.roi < 0);
  assert.match(fmtPct(r.roi), /^-\d+%$/);
  assert.equal(r.payback, null);
});

test("over-cap and hostile inputs cannot produce NaN or Infinity", () => {
  const r = compute({
    ...base, users: 1e12, adoption: 500, hours: NaN, hourly: Infinity,
    uplift: -100, build: 1e12, aiCost: "x", maint: -1, confidence: 999,
  });
  assert.equal(r.inputs.users, 1000000);
  assert.equal(r.inputs.adoption, 100);
  assert.equal(r.inputs.confidence, 100);
  assert.equal(r.inputs.uplift, 0);
  const rendered = [r.adopters, r.benefit, r.runCost, r.net, r.horizonNet, ...r.cumulative];
  for (const v of rendered) assert.ok(Number.isFinite(v), String(v));
  assert.ok(r.payback === null || Number.isFinite(r.payback));
  assert.ok(r.roi === null || Number.isFinite(r.roi));
});

test("default demo case still computes the known result", () => {
  const r = compute(base);
  assert.equal(r.adopters, 500);
  assert.equal(Math.round(r.benefit), 280000);
  assert.equal(Math.round(r.net), 210000);
  assert.ok(Math.abs(r.payback - 600000 / 210000) < 1e-9);
});

test("walkthrough station maths wraps and projects inside the stage", () => {
  assert.equal(STATIONS.length, 6);
  assert.equal(nextIndex(5, 1, 6), 0);
  assert.equal(nextIndex(0, -1, 6), 5);
  assert.equal(shortestTurn(350, 10), 20);
  assert.equal(targetYaw(null), 0);
  const p = projectPoint({ x: 1, y: 0.08, z: 0 }, { yaw: -18, pitch: 52, zoom: 1 }, { w: 390, h: 340 });
  assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
});
