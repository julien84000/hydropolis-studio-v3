"use strict";

const catalogue = require("./public/catalog_whitebirk.json");
const references = new Set(catalogue.map(row => row.reference));

function readCosts(raw) {
  if (!raw || typeof raw !== "string" || raw.length > 12000) return null;
  try {
    const data = JSON.parse(raw);
    if (!data || typeof data !== "object" || Array.isArray(data)) return null;
    const entries = Object.entries(data);
    if (!entries.length || entries.some(([ref, cents]) =>
      !references.has(ref) || !Number.isSafeInteger(cents) || cents < 1 || cents > 10_000_000)) return null;
    return new Map(entries);
  } catch { return null; }
}

function estimate(items, costs) {
  if (!Array.isArray(items) || !items.length || items.length > 300)
    return { status: "invalid" };
  let cents = 0;
  const missing = new Set();
  for (const item of items) {
    if (!item || !references.has(item.reference) || !Number.isInteger(item.quantity) ||
        item.quantity < 1 || item.quantity > 999) return { status: "invalid" };
    const unit = costs.get(item.reference);
    if (unit === undefined) missing.add(item.reference);
    else cents += unit * item.quantity;
  }
  if (missing.size) return { status: "missing", references: [...missing] };
  return { status: "estimated", netPurchase: cents / 100, currency: "EUR", taxBasis: "HT" };
}

function install(app, { requireAuth, requireAdmin, env = process.env }) {
  const costs = readCosts(env.HYDRO_WHITEBIRK_COSTS_CENTS);
  app.post("/api/whitebirk/purchase-estimate", requireAuth, requireAdmin, (req, res) => {
    res.set({ "Cache-Control":"private, no-store, max-age=0", "Pragma":"no-cache", "Surrogate-Control":"no-store", "Vary":"Authorization" });
    if (!costs) return res.status(503).json({ status:"not-configured" });
    const output = estimate(req.body?.items, costs);
    return res.status(output.status === "invalid" ? 400 : 200).json(output);
  });
}

module.exports = { readCosts, estimate, install };
