// Re-applies the tenant row-level-security policies. Safe to run on every deploy.
import { applyTenantRlsPolicies } from "../src/db/rls.ts";
import { pool } from "../src/db/index.ts";
await applyTenantRlsPolicies();
console.log("✔ tenant RLS policies");
await pool.end();
