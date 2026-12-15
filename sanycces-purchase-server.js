"use strict";

function readDecimal(value, max) {
  const s = String(value ?? "").trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) && n <= max ? n : null;
}

function readSanyccesPurchaseTerms(env = process.env) {
  const basis = env.SANYCCES_FRANCO_BASIS;
  return {
    discountPercent: readDecimal(env.SANYCCES_DISCOUNT_PERCENT, 100),
    freeShippingThreshold: readDecimal(env.SANYCCES_FRANCO_EUR, 10000000),
    thresholdBasis: basis === "public" || basis === "net" ? basis : null,
    belowThresholdShipping: readDecimal(env.SANYCCES_PORT_BELOW_FRANCO_EUR, 10000000)
  };
}

function computeSanyccesPurchase(publicSubtotal, terms = readSanyccesPurchaseTerms()) {
  if (!Number.isFinite(publicSubtotal) || publicSubtotal < 0) return { net: null, freight: null };
  const cents = n => Math.round((n + Number.EPSILON) * 100);
  const net = terms.discountPercent === null ? null : cents(publicSubtotal * (1 - terms.discountPercent / 100)) / 100;
  const base = terms.thresholdBasis === "public" ? publicSubtotal : terms.thresholdBasis === "net" ? net : null;
  const freight = base === null || terms.freeShippingThreshold === null ? null
    : cents(base) >= cents(terms.freeShippingThreshold) ? 0 : terms.belowThresholdShipping;
  return { net, freight };
}

module.exports = { readSanyccesPurchaseTerms, computeSanyccesPurchase };
