import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { canDeleteGalleryComment } from "@/lib/gallery-delete-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function json(ok: boolean, data: any, status = 200) {
  return NextResponse.json({ ok, ...data }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: rawId } = await params;
    const id = Number(String(rawId || "").trim());
    if (!Number.isFinite(id) || id <= 0) return json(false, { error: "invalid_id" }, 400);
    if (!(await canDeleteGalleryComment(id))) return json(false, { error: "forbidden" }, 403);

    // Find post_id to decrement comments_count
    let postId: number | null = null;
    try {
      const res = await db.query("SELECT post_id FROM gallery_comments WHERE id = $1 LIMIT 1", [id]);
      postId = Number(res.rows?.[0]?.post_id || 0) || null;
    } catch {}

    await db.query("DELETE FROM gallery_comments WHERE id = $1", [id]);
    if (postId) {
      try {
        await db.query("UPDATE gallery_posts SET comments_count = GREATEST(COALESCE(comments_count,0) - 1, 0) WHERE id = $1", [postId]);
      } catch {}
    }

    return json(true, { deleted: true }, 200);
  } catch (e: any) {
    return json(false, { error: String(e?.message || e) }, 500);
  }
}
