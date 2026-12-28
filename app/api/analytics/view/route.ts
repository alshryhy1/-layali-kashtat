import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VIEW_COOKIE = "kashtat_view";
const DAY_SECONDS = 60 * 60 * 24;

function hostOf(value: string | null): string | null {
  if (!value) return null;
  try {
    return new URL(value).host.toLowerCase();
  } catch {
    return null;
  }
}

function requestHost(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
  return forwarded.split(",")[0].trim().toLowerCase();
}

function sameSite(req: Request): boolean {
  const host = requestHost(req);
  if (!host) return false;
  const originHost = hostOf(req.headers.get("origin"));
  const refererHost = hostOf(req.headers.get("referer"));
  return originHost === host || refererHost === host;
}

function hasViewCookie(req: Request): boolean {
  const cookie = req.headers.get("cookie") || "";
  return new RegExp(`(?:^|;\\s*)${VIEW_COOKIE}=`).test(cookie);
}

export async function POST(req: Request) {
  if (!sameSite(req)) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }

  const response = NextResponse.json({ success: true, counted: !hasViewCookie(req) });
  if (hasViewCookie(req)) return response;

  try {
    await db.query(`
      INSERT INTO site_analytics (key, value)
      VALUES ('total_views', 1)
      ON CONFLICT (key)
      DO UPDATE SET value = site_analytics.value + 1, updated_at = NOW()
    `);
    response.cookies.set(VIEW_COOKIE, "1", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: DAY_SECONDS,
      path: "/",
    });
    return response;
  } catch (error) {
    console.error("Analytics error:", error);
    return NextResponse.json({ success: false }, { status: 500 });
  }
}
