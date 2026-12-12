import { pool } from "./index";

export const TENANT_SCOPED_TABLES = [
  "invoices",
  "memberships",
  "departments",
  "courses",
  "classes",
  "enrollments",
  "class_sessions",
  "session_join_tokens",
  "recordings",
  "attendance_records",
  "materials",
  "assignments",
  "submissions",
  "exams",
  "exam_attempts",
  "announcements",
  "files",
] as const;

/**
 * Applies PostgreSQL Row-Level Security (RLS) defense-in-depth policies on all
 * tenant-scoped tables. Policies are FAIL-CLOSED: when
 * `app.current_tenant_id` is missing, empty, or mismatched, no rows are visible
 * and no writes are allowed. FORCE ROW LEVEL SECURITY ensures the table owner
 * is also subject to the policy (superusers still bypass RLS at the engine
 * level, so production must connect with a restricted non-superuser role).
 *
 * The application sets transaction-local context via
 * `SELECT set_config('app.current_tenant_id', $1, true)` inside transactions
 * (see src/lib/auth.ts `setTenantRlsContext`).
 */
export async function applyTenantRlsPolicies(): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const table of TENANT_SCOPED_TABLES) {
      await client.query(`ALTER TABLE "${table}" ENABLE ROW LEVEL SECURITY;`);
      await client.query(`ALTER TABLE "${table}" FORCE ROW LEVEL SECURITY;`);
      const policyName = `${table}_tenant_isolation`;
      await client.query(`DROP POLICY IF EXISTS "${policyName}" ON "${table}";`);
      await client.query(`
        CREATE POLICY "${policyName}" ON "${table}"
        USING (
          current_setting('app.current_tenant_id', true) IS NOT NULL
          AND current_setting('app.current_tenant_id', true) <> ''
          AND tenant_id::text = current_setting('app.current_tenant_id', true)
        )
        WITH CHECK (
          current_setting('app.current_tenant_id', true) IS NOT NULL
          AND current_setting('app.current_tenant_id', true) <> ''
          AND tenant_id::text = current_setting('app.current_tenant_id', true)
        );
      `);
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function getRlsStatus(): Promise<Array<{ table: string; rlsEnabled: boolean; policyCount: number }>> {
  const result = await pool.query<{
    tablename: string;
    rowsecurity: boolean;
    policy_count: string;
  }>(
    `
    SELECT
      t.tablename,
      t.rowsecurity,
      COUNT(p.policyname)::text AS policy_count
    FROM pg_tables t
    LEFT JOIN pg_policies p ON p.tablename = t.tablename AND p.schemaname = t.schemaname
    WHERE t.schemaname = 'public' AND t.tablename = ANY($1::text[])
    GROUP BY t.tablename, t.rowsecurity
    ORDER BY t.tablename
    `,
    [Array.from(TENANT_SCOPED_TABLES)]
  );

  return result.rows.map((r) => ({
    table: r.tablename,
    rlsEnabled: r.rowsecurity,
    policyCount: Number(r.policy_count),
  }));
}
