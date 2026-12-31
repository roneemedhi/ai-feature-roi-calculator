/* Pure ROI maths. Every numeric input is clamped to 0..1,000,000 first
   (percentages then to 0..100), so no input can produce NaN or Infinity
   in a rendered result. Payback/ROI that cannot be computed are returned
   as null and rendered as words ("Never", "Immediate", "No cost base"). */
export const INPUT_CAP = 1000000;

export function clampInput(value, cap = INPUT_CAP) {
  const n = typeof value === "number" ? value : parseFloat(value);
  if (!Number.isFinite(n)) return 0;
  return Math.min(cap, Math.max(0, n));
}

/* Returns {value, clamped, reason} so the UI can explain, in plain words,
   when a typed number was adjusted instead of silently changing it. */
export function clampExplain(raw, cap = INPUT_CAP) {
  const n = typeof raw === "number" ? raw : parseFloat(raw);
  if (raw === "" || raw === null || raw === undefined) {
    return { value: 0, clamped: false, reason: "" };
  }
  if (!Number.isFinite(n)) {
    return { value: 0, clamped: true, reason: "not a number, treated as 0" };
  }
  if (n < 0) return { value: 0, clamped: true, reason: "below 0, treated as 0" };
  if (n > cap) {
    return {
      value: cap,
      clamped: true,
      reason: "above the " + cap.toLocaleString("en-IN") + " cap, treated as " + cap.toLocaleString("en-IN"),
    };
  }
  return { value: n, clamped: false, reason: "" };
}

export function sanitiseInputs(i) {
  const pct = (v) => Math.min(100, clampInput(v));
  return {
    feature: String(i.feature || "AI feature").slice(0, 80),
    currency: ["INR", "USD", "GBP", "EUR"].includes(i.currency) ? i.currency : "INR",
    users: clampInput(i.users),
    adoption: pct(i.adoption),
    hours: clampInput(i.hours),
    hourly: clampInput(i.hourly),
    uplift: clampInput(i.uplift),
    build: clampInput(i.build),
    aiCost: clampInput(i.aiCost),
    maint: clampInput(i.maint),
    confidence: pct(i.confidence),
    horizon: [12, 24, 36].includes(i.horizon) ? i.horizon : 12,
  };
}

export function compute(raw) {
  const i = sanitiseInputs(raw);
  const adopters = (i.users * i.adoption) / 100;
  const valuePerAdopter = ((i.hours * i.hourly + i.uplift) * i.confidence) / 100;
  const benefit = adopters * valuePerAdopter;
  const runCost = i.aiCost + i.maint;
  const net = benefit - runCost;
  /* null = never pays back; 0 = immediate (no build cost, positive net). */
  const payback = net > 0 ? (i.build === 0 ? 0 : i.build / net) : null;
  const year1Cost = i.build + 12 * runCost;
  const year1Benefit = 12 * benefit;
  /* null = no cost base, a percentage would be meaningless (was Infinity). */
  const roi = year1Cost > 0 ? (year1Benefit - year1Cost) / year1Cost : null;
  const ratio = year1Cost > 0 ? year1Benefit / year1Cost : null;
  const horizonNet = i.horizon * net - i.build;
  const beAdopters = valuePerAdopter > 0 ? runCost / valuePerAdopter : null;
  const beAdoption =
    beAdopters !== null && i.users > 0 ? (beAdopters / i.users) * 100 : null;
  const maxBuild12 = Math.max(0, 12 * net);
  const cumulative = [];
  for (let m = 0; m <= i.horizon; m++) cumulative.push(m * net - i.build);
  const edges = [];
  if (i.users === 0) edges.push("Zero users means zero adopters and zero benefit, however good the feature is.");
  if (i.adoption === 0 && i.users > 0) edges.push("Zero adoption means the benefit is zero until someone actually uses it.");
  if (runCost === 0 && i.build === 0) edges.push("Zero build and running cost means there is no cost base, so ROI percentage is not shown. The net is pure benefit on these assumptions.");
  if (net < 0) edges.push("Monthly net is negative, so payback is never on these assumptions and Year-1 ROI is negative.");
  if (payback === 0) edges.push("Payback is immediate because there is no build cost to recover and monthly net is positive.");
  if (valuePerAdopter === 0 && adopters > 0) edges.push("Value per adopter is zero, so break-even adopters cannot be reached at any adoption level.");
  return {
    inputs: i, adopters, valuePerAdopter, benefit, runCost, net, payback,
    roi, ratio, horizonNet, beAdopters, beAdoption, maxBuild12, cumulative, edges,
  };
}

export function fmt(v, cur) {
  if (!Number.isFinite(v)) return "—";
  try {
    return new Intl.NumberFormat(cur === "INR" ? "en-IN" : "en-US", {
      style: "currency", currency: cur, maximumFractionDigits: 0,
    }).format(v);
  } catch (e) {
    return Math.round(v).toLocaleString("en-IN");
  }
}
export function fmtNum(v) {
  return Number.isFinite(v) ? Math.round(v).toLocaleString("en-IN") : "—";
}
export function fmtPayback(p) {
  if (p === null || p === undefined || !Number.isFinite(p)) return "Never (net ≤ 0)";
  if (p === 0) return "Immediate";
  if (p < 1) return "≈ " + Math.max(1, Math.round(p * 30)) + " days";
  return p.toFixed(1) + " months";
}
export function fmtPct(v) {
  if (v === null || v === undefined || !Number.isFinite(v)) return "No cost base";
  return (v * 100).toFixed(0) + "%";
}
export function fmtRatio(v) {
  if (v === null || v === undefined || !Number.isFinite(v)) return "No cost base";
  return v.toFixed(2) + "×";
}
