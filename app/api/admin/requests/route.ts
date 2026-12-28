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
    const result = await db.query(
      `SELECT cr.id::text AS id,
              COALESCE(cr.ref, cr.id::text) AS ref,
              COALESCE(cr.email, p.email) AS email,
              COALESCE(cr.phone, p.phone::text) AS phone,
              COALESCE(cr.city, c.name::text) AS city,
              cr.service_type,
              cr.status,
              cr.notes,
              cr.created_at
       FROM customer_requests cr
       LEFT JOIN profiles p ON p.id = cr.customer_id
       LEFT JOIN cities c ON c.id = cr.city_id
       ORDER BY cr.created_at DESC
       LIMIT 200`
    );
    return NextResponse.json(result.rows || []);
  } catch {
    try {
      const result = await db.query(
        `SELECT id::text AS id,
                COALESCE(ref, id::text) AS ref,
                email,
                phone,
                city,
                service_type,
                status,
                notes,
                created_at
         FROM customer_requests
         ORDER BY created_at DESC
         LIMIT 200`
      );
      return NextResponse.json(result.rows || []);
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : String(e);
      return NextResponse.json({ error: message }, { status: 500 });
    }
  }
}
