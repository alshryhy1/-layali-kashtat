import { db } from "@/lib/db";

const MODERATION = new Set(["approved", "rejected", "pending", "removed", "hidden"]);

function cleanId(id: string) {
  const value = String(id || "").trim();
  if (!value || value.length > 80) return "";
  return value;
}

export async function setGalleryModeration(id: string, status: string) {
  const postId = cleanId(id);
  if (!postId || !MODERATION.has(status)) return;
  try {
    await db.query("ALTER TABLE gallery_posts ADD COLUMN IF NOT EXISTS moderation_status text");
  } catch {}
  await db.query("UPDATE gallery_posts SET moderation_status = $2 WHERE id::text = $1", [postId, status]);
}

export async function deleteGalleryPost(id: string) {
  const postId = cleanId(id);
  if (!postId) return;
  try {
    await db.query("DELETE FROM gallery_comments WHERE post_id::text = $1", [postId]);
  } catch {}
  await db.query("DELETE FROM gallery_posts WHERE id::text = $1", [postId]);
}

export async function setHarajHidden(id: string, hidden: boolean) {
  const itemId = cleanId(id);
  if (!itemId) return;
  await db.query("ALTER TABLE haraj_items ADD COLUMN IF NOT EXISTS admin_hidden boolean DEFAULT false");
  await db.query("UPDATE haraj_items SET admin_hidden = $2 WHERE id::text = $1", [itemId, hidden]);
}

export async function deleteHarajItem(id: string) {
  const itemId = cleanId(id);
  if (!itemId) return;
  try {
    await db.query("DELETE FROM haraj_item_images WHERE item_id::text = $1", [itemId]);
  } catch {}
  await db.query("DELETE FROM haraj_items WHERE id::text = $1", [itemId]);
}

export async function setServiceModeration(id: string, status: string) {
  const serviceId = cleanId(id);
  if (!serviceId || !["approved", "rejected", "pending"].includes(status)) return;
  await db.query(
    `UPDATE provider_services
     SET moderation_status = $2,
         is_active = CASE WHEN $2 = 'approved' THEN true ELSE false END
     WHERE id::text = $1`,
    [serviceId, status]
  );
}

export async function setServiceActive(id: string, active: boolean) {
  const serviceId = cleanId(id);
  if (!serviceId) return;
  await db.query("UPDATE provider_services SET is_active = $2 WHERE id::text = $1", [serviceId, active]);
}

export async function deleteService(id: string) {
  const serviceId = cleanId(id);
  if (!serviceId) return;
  try {
    await db.query("DELETE FROM provider_services WHERE id::text = $1", [serviceId]);
  } catch {
    await db.query(
      `UPDATE provider_services
       SET is_active = false, moderation_status = 'rejected'
       WHERE id::text = $1`,
      [serviceId]
    );
  }
}

export async function setCommunityModeration(id: string, status: string) {
  const postId = cleanId(id);
  if (!postId || !MODERATION.has(status)) return;
  await db.query("UPDATE community_posts SET moderation_status = $2 WHERE id::text = $1", [postId, status]);
}

export async function deleteCommunityPost(id: string) {
  const postId = cleanId(id);
  if (!postId) return;
  await db.query("DELETE FROM community_posts WHERE id::text = $1", [postId]);
}

export async function removeChatMessage(id: string) {
  const messageId = cleanId(id);
  if (!messageId) return;
  try {
    await db.query(
      `UPDATE messages
       SET content = $2,
           media_url = NULL,
           moderation_status = 'removed',
           moderation_reason = 'admin_removed',
           moderated_at = NOW()
       WHERE id::text = $1`,
      [messageId, "[تم حذف هذه الرسالة بواسطة الإدارة]"]
    );
  } catch {
    await db.query(`UPDATE messages SET content = $2, media_url = NULL WHERE id::text = $1`, [
      messageId,
      "[تم حذف هذه الرسالة بواسطة الإدارة]",
    ]);
  }
}

export async function setBookingStatus(id: string, status: string) {
  const bookingId = cleanId(id);
  const next = String(status || "").trim().toLowerCase();
  if (!bookingId || !["cancelled", "confirmed", "completed", "pending"].includes(next)) return;
  await db.query("UPDATE bookings SET status = $2 WHERE id::text = $1", [bookingId, next]);
}
