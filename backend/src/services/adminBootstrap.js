import bcrypt from "bcryptjs";
import { query } from "../db/pool.js";

/**
 * Creates the admin account on boot from ADMIN_EMAIL / ADMIN_PASSWORD (set them in
 * Render's Environment tab), so no separate seeding step against the live database is
 * needed. An existing admin's password is only overwritten when ADMIN_RESET_PASSWORD=true.
 */
// Pasting "value" with the quotes into a hosting dashboard keeps the quotes as part of the value.
const unquote = (v) => String(v || "").trim().replace(/^(["'])(.*)\1$/, "$2");

export async function ensureAdmin() {
  const email = unquote(process.env.ADMIN_EMAIL).toLowerCase();
  const password = unquote(process.env.ADMIN_PASSWORD);
  if (!email && !password) {
    console.log("[admin] ADMIN_EMAIL/ADMIN_PASSWORD not set — no admin will be created.");
    return;
  }
  if (!email || password.length < 12) {
    console.error("[admin] ADMIN_EMAIL is missing or ADMIN_PASSWORD is shorter than 12 characters — admin NOT created.");
    return;
  }
  try {
    const existing = (await query("SELECT id FROM admins WHERE email = $1", [email])).rows[0];
    if (!existing) {
      await query("INSERT INTO admins (email, name, password_hash) VALUES ($1, 'Admin', $2)", [email, await bcrypt.hash(password, 12)]);
      console.log(`[admin] Created admin ${email}.`);
    } else if (process.env.ADMIN_RESET_PASSWORD === "true") {
      await query("UPDATE admins SET password_hash = $1 WHERE id = $2", [await bcrypt.hash(password, 12), existing.id]);
      console.log(`[admin] Reset password for ${email}. Remove ADMIN_RESET_PASSWORD now.`);
    } else {
      const row = (await query("SELECT password_hash FROM admins WHERE id = $1", [existing.id])).rows[0];
      const matches = await bcrypt.compare(password, row.password_hash);
      console.log(
        matches
          ? `[admin] Admin ${email} already exists and ADMIN_PASSWORD matches it.`
          : `[admin] Admin ${email} already exists with a DIFFERENT password than ADMIN_PASSWORD. Set ADMIN_RESET_PASSWORD=true once to overwrite it.`
      );
    }
  } catch (err) {
    console.error("[admin] Could not ensure admin (did you run npm run migrate?):", err.message);
  }
}
