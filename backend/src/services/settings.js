import { query } from "../db/pool.js";

const TERMS_DRAFT = `# Who we are

StayNex is a platform that lets students find and reserve hostel beds. Hostels are run by independent managers; StayNex is not the landlord.

# Reservations and payments

A bed is held for you for a short time while you pay. Your deposit goes directly to the hostel manager's account; the balance is due by the date shown on your booking. If the balance is not paid within the grace period, the booking can be forfeited and the bed released.

# Service fee

StayNex charges a service fee at checkout. It is non-refundable.

# Your responsibilities

Give accurate information, keep your password private, and follow the hostel's house rules.

# Cancellations

See the Cancellation & Refund Policy.

# Changes

We may update these terms; continued use means you accept the updated terms.

(Starter draft: have a lawyer review and edit before launch.)`;

const PRIVACY_DRAFT = `# What we collect

Your name, email, phone number, gender and booking and payment records. If you choose to fill in the roommate profile (interests, sports, lifestyle, religion), that is optional and is only used for anonymous roommate matching if you opt in.

# How we use it

To run your booking, send receipts and reminders by SMS and email, process payments through Paystack, and prevent fraud.

# Who sees it

Hostel managers see the name and phone number of students who book with them. Payment processing is handled by Paystack. We do not sell your data.

# Your rights

You can ask us to correct or delete your data by contacting support, subject to records we must keep for payments.

# Security

Passwords are stored hashed and payment card details never touch our servers.

(Starter draft: have a lawyer review and edit before launch, including registration under Ghana's Data Protection Act, 2012.)`;

// type: number | date | text | longtext | bool. Defaults apply until an admin saves a value.
export const SETTING_DEFS = {
  tab_hostels: { type: "bool", def: true, label: "Show the Hostels tab" },
  tab_selfcontained: { type: "bool", def: true, label: "Show the Self-contained rooms tab" },
  tab_apartments: { type: "bool", def: true, label: "Show the Apartments tab" },
  tab_storage: { type: "bool", def: false, label: "Show the Storage tab" },
  service_fee: { type: "number", min: 0, max: 1000, def: 50, label: "Service fee (₵, non-refundable)" },
  semester_start_date: { type: "date", def: process.env.SEMESTER_START_DATE || "2026-10-13", label: "Next semester start date" },
  auth_rate_limit: { type: "number", min: 5, max: 500, def: 40, label: "Login/signup attempts per IP per 15 min" },
  support_email: { type: "text", max: 120, def: "staynex7@gmail.com", label: "Support email" },
  support_phone: { type: "text", max: 40, def: "", label: "Support phone" },
  terms_text: { type: "longtext", max: 30000, def: TERMS_DRAFT, label: "Terms of Service" },
  privacy_text: { type: "longtext", max: 30000, def: PRIVACY_DRAFT, label: "Privacy Policy" },
  refund_text: { type: "longtext", max: 30000, def: "The StayNex service fee is non-refundable. Cancellation requests are reviewed by StayNex; any refund of hostel payments depends on the hostel's policy and is decided case by case.", label: "Cancellation & Refund Policy" },
};

let cache = null;
let loadedAt = 0;

function parse(key, raw) {
  const d = SETTING_DEFS[key];
  if (d.type === "bool") return raw === "true";
  return d.type === "number" ? Number(raw) : raw;
}

export async function getSettings() {
  if (cache && Date.now() - loadedAt < 15000) return cache;
  const out = {};
  for (const [k, d] of Object.entries(SETTING_DEFS)) out[k] = d.def;
  try {
    const rows = (await query("SELECT key, value FROM settings")).rows;
    for (const r of rows) if (SETTING_DEFS[r.key]) out[r.key] = parse(r.key, r.value);
  } catch (err) {
    console.error("Could not load settings, using defaults:", err.message);
  }
  cache = out;
  loadedAt = Date.now();
  return out;
}

/** Sync read for hot paths (rate limiter); falls back to the default before first load. */
export function getSettingSync(key) {
  return cache ? cache[key] : SETTING_DEFS[key].def;
}

/** Validate a partial update; returns { values } or { error }. */
export function validateSettings(input) {
  const values = {};
  for (const [k, v] of Object.entries(input || {})) {
    const d = SETTING_DEFS[k];
    if (!d) return { error: `Unknown setting: ${k}` };
    if (d.type === "bool") {
      if (!["true", "false", true, false].includes(v)) return { error: `${d.label} must be true or false.` };
      values[k] = String(v);
    } else if (d.type === "number") {
      const n = Number(v);
      if (v === "" || !Number.isFinite(n) || n < d.min || n > d.max) return { error: `${d.label} must be a number between ${d.min} and ${d.max}.` };
      values[k] = String(n);
    } else if (d.type === "date") {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(v)) || Number.isNaN(new Date(v).getTime())) return { error: `${d.label} must be a valid date (YYYY-MM-DD).` };
      values[k] = String(v);
    } else {
      const s = String(v ?? "");
      if (s.length > d.max) return { error: `${d.label} is too long (max ${d.max} characters).` };
      values[k] = s;
    }
  }
  // At least one tab must stay visible, or the site would have nothing to browse.
  const tabKeys = Object.keys(SETTING_DEFS).filter((k) => k.startsWith("tab_"));
  if (tabKeys.some((k) => k in values)) {
    const merged = {};
    for (const k of tabKeys) merged[k] = k in values ? values[k] === "true" : getSettingSync(k);
    if (!tabKeys.some((k) => merged[k])) return { error: "At least one tab must stay visible." };
  }
  return { values };
}

export async function saveSettings(values) {
  for (const [k, v] of Object.entries(values)) {
    await query(
      `INSERT INTO settings (key, value) VALUES ($1,$2)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
      [k, v]
    );
  }
  cache = null;
  return getSettings();
}

export async function getServiceFee() {
  return Number((await getSettings()).service_fee);
}
