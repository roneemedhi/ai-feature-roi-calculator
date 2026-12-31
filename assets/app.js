import { compute, clampExplain, fmt, fmtNum, fmtPayback, fmtPct, fmtRatio } from "./logic.js";

const $ = (id) => document.getElementById(id);
const UNLOCK_HASH = "77978c182979d18c4e7622ec2d92a6bd08af81190bc29b799d604260aa07c3c4";
let unlocked = false;
try { unlocked = localStorage.getItem("roi-unlocked") === "1"; } catch (e) { /* private mode */ }

const NUMERIC = [
  ["users", "Monthly active users", 1000000],
  ["adoption", "Expected adoption %", 100],
  ["hours", "Hours saved", 1000000],
  ["hourly", "Loaded cost per hour", 1000000],
  ["uplift", "Extra revenue per adopter", 1000000],
  ["build", "One-time build cost", 1000000],
  ["aiCost", "Monthly AI + infra cost", 1000000],
  ["maint", "Monthly maintenance cost", 1000000],
  ["confidence", "Benefit confidence %", 100],
];

function inputs() {
  const raw = {
    feature: $("feature").value.trim() || "AI feature",
    currency: $("currency").value,
    horizon: parseInt($("horizon").value, 10) || 12,
  };
  const notes = [];
  for (const [id, label, cap] of NUMERIC) {
    const explained = clampExplain($(id).value, cap);
    raw[id] = explained.value;
    if (explained.clamped) notes.push(label + " was " + explained.reason + ".");
  }
  const note = $("clampNote");
  if (notes.length) {
    note.textContent = "Adjusted so the maths stays honest: " + notes.join(" ") +
      " Every number here is kept between 0 and 1,000,000, percentages between 0 and 100.";
    note.hidden = false;
  } else {
    note.textContent = "";
    note.hidden = true;
  }
  return raw;
}

function cls(el, v) { el.className = v > 0 ? "pos" : v < 0 ? "neg" : "mid"; }

function chart(cum, cur) {
  const w = 520, h = 190, pad = 8, n = cum.length, bw = (w - pad * 2) / n;
  const max = Math.max(...cum, 0), min = Math.min(...cum, 0), range = max - min || 1;
  const y = (v) => 10 + ((max - v) / range) * (h - 34);
  const zeroY = y(0);
  let bars = "";
  cum.forEach((v, m) => {
    const bh = Math.max(2, Math.abs(y(v) - zeroY));
    bars += '<rect x="' + (pad + m * bw + 2) + '" y="' + Math.min(y(v), zeroY) +
      '" width="' + Math.max(1, bw - 4) + '" height="' + bh + '" rx="3" fill="' +
      (v >= 0 ? "var(--good)" : "var(--bad)") + '"><title>Month ' + m + ": " + fmt(v, cur) + "</title></rect>";
  });
  $("chart").innerHTML = '<svg viewBox="0 0 ' + w + " " + h + '" aria-hidden="true"><line x1="' + pad +
    '" x2="' + (w - pad) + '" y1="' + zeroY + '" y2="' + zeroY +
    '" stroke="var(--muted)" stroke-dasharray="4 4"/>' + bars +
    '<text x="' + pad + '" y="' + (h - 4) + '" fill="var(--muted)" font-size="11">Month 0</text>' +
    '<text x="' + (w - pad - 52) + '" y="' + (h - 4) + '" fill="var(--muted)" font-size="11">Month ' +
    (n - 1) + "</text></svg>";
  const firstPositive = cum.findIndex((v) => v >= 0);
  $("chartSummary").textContent = "Cumulative cash flow starts at " + fmt(cum[0], cur) +
    " in month 0 and ends at " + fmt(cum[cum.length - 1], cur) + " in month " + (cum.length - 1) + ". " +
    (firstPositive === -1
      ? "It never turns positive in this horizon."
      : firstPositive === 0
        ? "It is positive from the start."
        : "It first turns positive in month " + firstPositive + ".");
}

function render() {
  const r = compute(inputs());
  const i = r.inputs, cur = i.currency;
  $("sAdopters").textContent = fmtNum(r.adopters);
  $("sBenefit").textContent = fmt(r.benefit, cur);
  $("sRunCost").textContent = fmt(r.runCost, cur);
  $("sNet").textContent = fmt(r.net, cur); cls($("sNet"), r.net);
  $("sPayback").textContent = fmtPayback(r.payback);
  cls($("sPayback"), r.payback !== null && r.payback <= 12 ? 1 : -1);
  $("sRoi").textContent = fmtPct(r.roi); cls($("sRoi"), r.roi === null ? 0 : r.roi);
  $("sHorizonLabel").textContent = i.horizon + "-month net (after build cost)";
  $("sHorizonNet").textContent = fmt(r.horizonNet, cur); cls($("sHorizonNet"), r.horizonNet);
  $("sRatio").textContent = fmtRatio(r.ratio);
  let t, x;
  if (r.net <= 0) {
    t = "🛑 Reconsider — it loses money monthly";
    x = i.feature + " does not cover its running costs on these assumptions. Cut scope, raise adoption/value, or don't build it.";
  } else if (r.payback !== null && r.payback <= 6 && r.roi !== null && r.roi >= 0.5) {
    t = "✅ Build — strong case";
    x = i.feature + " pays back in " + fmtPayback(r.payback) + " with Year-1 ROI of " + fmtPct(r.roi) + ". Still pilot to validate adoption before full rollout.";
  } else if (r.payback !== null && r.payback <= 12) {
    t = "🧪 Pilot first — plausible case";
    x = "Payback in " + fmtPayback(r.payback) + ". Run a small pilot to prove adoption and time saved, then re-run this with real numbers.";
  } else if (r.roi === null) {
    t = "🧪 Pilot first — no cost base";
    x = "There is no build or running cost in these assumptions, so payback is " + fmtPayback(r.payback) +
      " and no ROI percentage is shown. Add real costs before treating this as a business case.";
  } else {
    t = "⚠️ Weak case — payback beyond a year";
    x = "Payback takes " + fmtPayback(r.payback) + ". Reduce build cost, phase the scope, or find a higher-value use case first.";
  }
  $("verdictTitle").textContent = t;
  $("verdictText").textContent = x;
  const edge = $("edgeNote");
  if (r.edges.length) {
    edge.textContent = r.edges.join(" ");
    edge.hidden = false;
  } else {
    edge.textContent = "";
    edge.hidden = true;
  }
  chart(r.cumulative, cur);
  if (unlocked) renderFull(r);
  return r;
}

function renderFull(r) {
  const i = r.inputs, cur = i.currency;
  $("beAdopters").textContent = r.beAdopters === null ? "Never (value is 0)" : fmtNum(r.beAdopters);
  $("beAdoption").textContent = r.beAdoption === null ? "—" : r.beAdoption.toFixed(1) + "%";
  $("beValue").textContent = fmt(r.valuePerAdopter, cur);
  $("beBuild").textContent = fmt(r.maxBuild12, cur);
  const scenarios = [
    ["Adoption −50%", { adoption: i.adoption * 0.5 }],
    ["Adoption −25%", { adoption: i.adoption * 0.75 }],
    ["Base case", {}],
    ["Adoption +25%", { adoption: Math.min(100, i.adoption * 1.25) }],
    ["Adoption +50%", { adoption: Math.min(100, i.adoption * 1.5) }],
    ["Running costs +50%", { aiCost: i.aiCost * 1.5, maint: i.maint * 1.5 }],
    ["Build cost +50%", { build: i.build * 1.5 }],
    ["Confidence 50%", { confidence: 50 }],
  ];
  $("sensTable").querySelector("tbody").innerHTML = scenarios.map(([name, over]) => {
    const s = compute({ ...i, ...over });
    return "<tr><td>" + name + "</td><td>" + fmtNum(s.adopters) + "</td><td>" + fmt(s.net, cur) +
      "</td><td>" + fmtPayback(s.payback) + "</td><td>" + fmtPct(s.roi) + "</td></tr>";
  }).join("");
  let cum = -i.build;
  let rows = "<tr><td>0 (build)</td><td>—</td><td>—</td><td>" + fmt(-i.build, cur) + "</td><td>" + fmt(cum, cur) + "</td></tr>";
  for (let m = 1; m <= 12; m++) {
    cum += r.net;
    rows += "<tr><td>" + m + "</td><td>" + fmt(r.benefit, cur) + "</td><td>" + fmt(r.runCost, cur) +
      "</td><td>" + fmt(r.net, cur) + "</td><td>" + fmt(cum, cur) + "</td></tr>";
  }
  $("projTable").querySelector("tbody").innerHTML = rows;
}

function showUnlocked() {
  $("lockedPreview").classList.add("hidden");
  $("unlocked").classList.remove("hidden");
  render();
}
async function sha256(s) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
$("unlockForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const code = $("unlockCode").value.trim().toUpperCase();
  if (!code) { $("unlockMsg").textContent = "Enter your activation code."; return; }
  try {
    if ((await sha256(code)) === UNLOCK_HASH) {
      unlocked = true;
      try { localStorage.setItem("roi-unlocked", "1"); } catch (err) { /* still unlocked this visit */ }
      showUnlocked();
    } else {
      $("unlockMsg").textContent = "That code doesn't match. Check it, or contact us if you are an existing buyer of the ₹499 package.";
    }
  } catch (err) {
    $("unlockMsg").textContent = "Unlock needs a secure (https) page. Please open roi.productbyronee.me.";
  }
});
$("csvBtn").addEventListener("click", () => {
  if (!unlocked) return;
  const r = render(), i = r.inputs;
  const rows = [
    ["AI Feature ROI Calculator — full model"], ["Feature", i.feature], ["Currency", i.currency],
    ["Monthly active users", i.users], ["Adoption %", i.adoption], ["Adopters", Math.round(r.adopters)],
    ["Hours saved/adopter/month", i.hours], ["Loaded hourly cost", i.hourly],
    ["Revenue uplift/adopter/month", i.uplift], ["Confidence %", i.confidence],
    ["Build cost", i.build], ["Monthly AI/infra", i.aiCost], ["Monthly maintenance", i.maint],
    ["Monthly benefit", Math.round(r.benefit)], ["Monthly net", Math.round(r.net)],
    ["Payback months", r.payback !== null ? r.payback.toFixed(2) : "never"],
    ["Year-1 ROI %", r.roi !== null ? (r.roi * 100).toFixed(1) : "no cost base"],
    ["Break-even adopters", r.beAdopters !== null ? Math.round(r.beAdopters) : "never"],
    ["Break-even adoption %", r.beAdoption !== null ? r.beAdoption.toFixed(1) : ""],
    [], ["Month", "Benefit", "Running cost", "Net", "Cumulative"], [0, 0, 0, -i.build, -i.build],
  ];
  let cum = -i.build;
  for (let m = 1; m <= 12; m++) {
    cum += r.net;
    rows.push([m, Math.round(r.benefit), r.runCost, Math.round(r.net), Math.round(cum)]);
  }
  rows.push([], ["Estimates only — not financial advice."]);
  const csv = rows.map((row) => row.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = "ai-feature-roi-model.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
});
$("copyBtn").addEventListener("click", async () => {
  if (!unlocked) return;
  const r = render(), i = r.inputs, cur = i.currency;
  const s = i.feature + ": " + fmtNum(r.adopters) + " adopters/mo, benefit " + fmt(r.benefit, cur) +
    "/mo, net " + fmt(r.net, cur) + "/mo, payback " + fmtPayback(r.payback) + ", Year-1 ROI " +
    fmtPct(r.roi) + ", break-even adoption " +
    (r.beAdoption !== null ? r.beAdoption.toFixed(1) + "%" : "—") +
    ". (Estimate from roi.productbyronee.me — validate with a pilot.)";
  try {
    await navigator.clipboard.writeText(s);
    $("copyMsg").textContent = "Board summary copied.";
  } catch (e) {
    $("copyMsg").textContent = s;
  }
});
$("printBtn").addEventListener("click", () => window.print());
$("calcForm").addEventListener("input", render);
$("calcForm").addEventListener("submit", (e) => e.preventDefault());
if (unlocked) showUnlocked(); else render();
