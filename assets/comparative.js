"use strict";
const el = id => document.getElementById(id);
const fmt = n => typeof n === "number" && Number.isFinite(n) ? n.toFixed(3) : "Not available";
const val = v => v === null || v === undefined || v === "" ? "Not available" : String(v);
function table(id, rows) {
  const body = el(id);
  body.replaceChildren();
  for (const values of rows) {
    const tr = document.createElement("tr");
    for (const value of values) {
      const td = document.createElement("td");
      td.textContent = val(value);
      tr.append(td);
    }
    body.append(tr);
  }
}
function metric(label, value, note) {
  const card = document.createElement("article");
  card.className = "metric-card";
  for (const [cls, text] of [["metric-label", label], ["metric-value", value], ["metric-note", note]]) {
    const node = document.createElement("div");
    node.className = cls;
    node.textContent = val(text);
    card.append(node);
  }
  el("metrics").append(card);
}
function pick(m) {
  if (!m || !m.selection) return "Not recorded";
  return m.selection + " / " + val(m.finish_position ?? m.result_code);
}
function render(data) {
  const latest = data.latest_card;
  const card = (data.recent_cards || []).find(x => x.date === latest?.date);
  const races = latest?.races || [];
  el("status").textContent = latest ? "Evaluated card: " + val(latest.date) + " • Ledger generated: " + val(data.generated_at_utc) : "No evaluated card available.";
  metric("Results recorded", card ? card.completed_results + "/" + card.itv7_legs : null, "Provider results, not independent corroboration");
  metric("Baseline winners", card?.models?.transparent_baseline?.legs_scored ? card.models.transparent_baseline.wins + "/" + card.models.transparent_baseline.legs_scored : null, "Recorded selection outcomes");
  metric("Shadow winners", card?.models?.quant_shadow?.legs_scored ? card.models.quant_shadow.wins + "/" + card.models.quant_shadow.legs_scored : null, "Experimental model");
  metric("Review checkpoint", data.ledger?.retuning_threshold_cards, "Minimum cards; not automatic promotion");
  table("models", Object.values(card?.models || {}).map(m => [m.label, m.legs_scored, m.legs_scored ? m.wins : "Not scored", m.legs_scored ? m.top3_finishes : "Not scored", fmt(m.mean_log_loss), fmt(m.mean_brier_score)]));
  function filter() {
    const mode = el("filter").value;
    const rows = races.flatMap(r => {
      const a = r.models?.transparent_baseline, b = r.models?.quant_shadow;
      const both = Boolean(a?.selection && b?.selection);
      const agrees = both && a.selection === b.selection;
      if (mode === "disagree" && (!both || agrees)) return [];
      if (mode === "missing" && r.winner && both && r.models?.frozen_scc?.selection) return [];
      return [[val(r.course) + " · " + val(r.off_time) + " (source time)", r.winner, pick(a), pick(b), both ? agrees ? "Same" : "Different" : "Not comparable"]];
    });
    table("races", rows.length ? rows : [["No matching races", "—", "—", "—", "—"]]);
  }
  el("filter").addEventListener("change", filter);
  filter();
  table("readiness", [
    ["Results source", latest?.source?.provider || "Not recorded"],
    ["Independent corroboration", "Not established by this ledger"],
    ["Full-field SP/BSP", "Not available in this view"],
    ["Uniform / market comparison", "Not certified in this ledger"],
    ["External human / AI forecasts", "Not integrated"],
    ["Challenger promotion", "Not authorised"]
  ]);
  table("history", (data.recent_cards || []).map(c => [c.date, c.completed_results + "/" + c.itv7_legs, c.models?.transparent_baseline?.legs_scored ? c.models.transparent_baseline.wins + "/" + c.models.transparent_baseline.legs_scored : "Not scored", c.models?.quant_shadow?.legs_scored ? c.models.quant_shadow.wins + "/" + c.models.quant_shadow.legs_scored : "Not scored"]));
}
fetch("data/latest.json", {cache: "no-store"}).then(r => {
  if (!r.ok) throw new Error("Ledger unavailable");
  return r.json();
}).then(render).catch(() => {
  el("status").textContent = "Research ledger unavailable. No figures can be confirmed.";
});
