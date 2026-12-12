import { NextResponse } from "next/server";
import { requirePlatformAuth } from "@/lib/auth";
import { checkBbbHealth } from "@/lib/bbb";

export const dynamic = "force-dynamic";

/** Platform admins: live status of the BigBlueButton server. */
export async function GET() {
  const auth = await requirePlatformAuth();
  if (!auth.ok) return auth.response;
  return NextResponse.json(await checkBbbHealth());
}
