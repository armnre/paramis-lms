/**
 * Production bootstrap (no demo data): platform settings, SaaS plans, tenant RLS, and one super admin.
 * Usage: ADMIN_EMAIL=you@x.ir ADMIN_PASSWORD='Strong123' ADMIN_NAME='نام' npx tsx scripts/bootstrap.mts
 */
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db, pool } from "../src/db/index.ts";
import { users } from "../src/db/schema.ts";
import { seedCore } from "../src/db/core-seed.ts";
import { applyTenantRlsPolicies } from "../src/db/rls.ts";

const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD || "";
const fullName = process.env.ADMIN_NAME || "مدیر کل پارامیس";
if (!email || password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
  console.error("Set ADMIN_EMAIL and ADMIN_PASSWORD (min 8 chars, letters + digits)."); process.exit(1);
}
await seedCore();
console.log("✔ settings & plans");
await applyTenantRlsPolicies();
console.log("✔ tenant RLS policies");
const passwordHash = await bcrypt.hash(password, 12);
const [existing] = await db.select().from(users).where(eq(users.email, email)).limit(1);
if (existing) {
  await db.update(users).set({ platformRole: "super_admin", passwordHash }).where(eq(users.id, existing.id));
  console.log(`✔ ${email} promoted to super_admin (password reset)`);
} else {
  await db.insert(users).values({ email, passwordHash, fullName, platformRole: "super_admin" });
  console.log(`✔ super admin ${email} created`);
}
await pool.end();
