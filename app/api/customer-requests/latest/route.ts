import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdminApi } from "@/lib/admin-profiles-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    let row: { ref: string | null; city: string | null; service_type: string | null } | undefined;
    try {
      const joined = await db.query(
        `SELECT COALESCE(cr.ref, cr.id::text) AS ref,
                COALESCE(cr.city, c.name::text) AS city,
                cr.service_type
         FROM customer_requests cr
         LEFT JOIN cities c ON c.id = cr.city_id
         ORDER BY cr.created_at DESC
         LIMIT 1`
      );
      row = joined.rows[0];
    } catch {
      const simple = await db.query(
        `SELECT COALESCE(ref, id::text) AS ref, city, service_type
         FROM customer_requests
         ORDER BY created_at DESC
         LIMIT 1`
      );
      row = simple.rows[0];
    }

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
