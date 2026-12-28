import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdminApi } from "@/lib/admin-profiles-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED = new Set(["pending", "new", "open", "approved", "rejected", "accepted"]);

function json(ok: boolean, data: Record<string, unknown>, status = 200) {
  return NextResponse.json(
    { ok, ...data },
    {
      status,
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
        Pragma: "no-cache",
        Expires: "0",
      },
    }
  );
}

function parseId(v: unknown) {
  const n = Number(String(v ?? "").trim());
  if (!Number.isFinite(n) || !Number.isInteger(n) || n <= 0) return null;
  return n;
}

async function updateStatus(req: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return json(false, { error: auth.error }, auth.status);

  const body = (await req.json().catch(() => null)) as { id?: unknown; status?: unknown } | null;
  const id = parseId(body?.id);
  const status = String(body?.status || "")
    .trim()
    .toLowerCase();

  if (!id) return json(false, { error: "Invalid id" }, 400);
  if (!ALLOWED.has(status)) return json(false, { error: "Invalid status" }, 400);

  const result = await db.query(
    `UPDATE customer_requests SET status = $2 WHERE id = $1::bigint RETURNING id, status`,
    [id, status]
  );
  if (!result.rows[0]) return json(false, { error: "Not found" }, 404);
  return json(true, { updated: result.rows[0] });
}

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return json(false, { error: auth.error }, auth.status);

  try {
    let result;
    try {
      result = await db.query(
        `SELECT id, status, service_type, city, created_at
         FROM customer_requests
         ORDER BY created_at DESC
         LIMIT 200`
      );
    } catch {
      result = await db.query(
        `SELECT cr.id, cr.status, cr.service_type, c.name::text AS city, cr.created_at
         FROM customer_requests cr
         LEFT JOIN cities c ON c.id = cr.city_id
         ORDER BY cr.created_at DESC
         LIMIT 200`
      );
    }
    return json(true, { items: result.rows || [], count: result.rows.length });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    return json(false, { error: message }, 500);
  }
}

export async function PATCH(req: Request) {
  try {
    return await updateStatus(req);
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    return json(false, { error: message }, 500);
  }
}

export async function POST(req: Request) {
  return PATCH(req);
}
