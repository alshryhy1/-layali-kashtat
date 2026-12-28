import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { verifyAdminSession } from "@/lib/auth-admin";
import { getSession } from "@/lib/auth-customer";

export async function isAdminRequest() {
  const token = (await cookies()).get("kashtat_admin")?.value;
  return verifyAdminSession(token);
}

export async function canDeleteGalleryPost(postId: number) {
  if (await isAdminRequest()) return true;
  const session = await getSession().catch(() => null);
  if (!session?.id) return false;
  const res = await db.query("SELECT user_id FROM gallery_posts WHERE id = $1 LIMIT 1", [postId]);
  const owner = String(res.rows?.[0]?.user_id || "");
  return Boolean(owner) && owner === String(session.id);
}

export async function canDeleteGalleryComment(commentId: number) {
  if (await isAdminRequest()) return true;
  const session = await getSession().catch(() => null);
  if (!session?.id) return false;
  const res = await db.query(
    `SELECT c.user_id AS comment_user_id, p.user_id AS post_user_id
     FROM gallery_comments c
     LEFT JOIN gallery_posts p ON p.id = c.post_id
     WHERE c.id = $1
     LIMIT 1`,
    [commentId]
  );
  const row = res.rows?.[0];
  if (!row) return false;
  const uid = String(session.id);
  return String(row.comment_user_id || "") === uid || String(row.post_user_id || "") === uid;
}
