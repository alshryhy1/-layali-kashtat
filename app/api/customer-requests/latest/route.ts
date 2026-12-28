import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-profiles-api";
import { latestAdminCustomerRequest } from "@/lib/admin-customer-requests";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const row = await latestAdminCustomerRequest();
    return NextResponse.json({
      latest: row
        ? {
            ref: row.ref,
            city: row.city,
            service_type: row.service_type,
          }
        : null,
    });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
