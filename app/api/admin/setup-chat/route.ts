import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdminApi } from "@/lib/admin-profiles-api";
import fs from "fs";
import path from "path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function readSetupSql(): string {
  const candidates = [
    path.join(process.cwd(), "scripts", "setup_chat.sql"),
    path.join(process.cwd(), "scripts\\setup_chat.sql"),
  ];
  for (const sqlPath of candidates) {
    if (fs.existsSync(sqlPath)) return fs.readFileSync(sqlPath, "utf8");
  }
  throw new Error("setup_chat.sql is missing");
}

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  try {
    const sql = readSetupSql();
    await db.query(sql);
    return NextResponse.json({ ok: true, message: "Chat setup executed successfully" });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    console.error("Setup Error:", e);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
