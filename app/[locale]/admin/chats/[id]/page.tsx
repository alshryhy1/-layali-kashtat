import Link from "next/link";
import { notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  AdminPageShell,
  AdminEmptyState,
  adminTableStyle,
  adminThStyle,
  adminTdStyle,
} from "@/components/AdminPageShell";
import AdminActionButton from "@/components/AdminActionButton";
import { requireAdminAction, requireAdminLocale, fmtAdminDate } from "@/lib/admin-auth-page";
import { safeRowsResult } from "@/lib/admin-portal-data";
import { removeChatMessage } from "@/lib/admin-content";
import { localeHref } from "@/lib/locales";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type MessageRow = {
  id: string;
  sender_role: string | null;
  content: string | null;
  media_url: string | null;
  moderation_status: string | null;
  created_at: string | null;
};

export default async function AdminChatDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const p = await params;
  const { locale, isAr } = await requireAdminLocale(Promise.resolve({ locale: p.locale }));
  const id = String(p.id || "").trim();
  if (!id) notFound();

  const conv = await db.query("SELECT id::text AS id FROM conversations WHERE id::text = $1 LIMIT 1", [id]).catch(() => null);
  if (!conv?.rows?.[0]) notFound();

  let loaded = await safeRowsResult<MessageRow>(
    `SELECT id::text AS id, sender_role::text AS sender_role, content, media_url,
            moderation_status, created_at::text AS created_at
     FROM messages
     WHERE conversation_id::text = $1
     ORDER BY created_at ASC
     LIMIT 200`,
    [id]
  );
  if (loaded.error) {
    loaded = await safeRowsResult<MessageRow>(
      `SELECT id::text AS id, sender_role::text AS sender_role, content, media_url,
              NULL::text AS moderation_status, created_at::text AS created_at
       FROM messages
       WHERE conversation_id::text = $1
       ORDER BY created_at ASC
       LIMIT 200`,
      [id]
    );
  }

  async function remove(formData: FormData) {
    "use server";
    await requireAdminAction();
    await removeChatMessage(String(formData.get("id") || ""));
    revalidatePath(localeHref(locale, `/admin/chats/${id}`));
  }

  return (
    <AdminPageShell
      locale={locale}
      title={isAr ? "رسائل المحادثة" : "Conversation messages"}
      subtitle={id}
    >
      <div style={{ marginBottom: 12 }}>
        <Link href={localeHref(locale, "/admin/chats")} style={{ fontSize: 14, fontWeight: 700, color: "#475569", textDecoration: "none" }}>
          {isAr ? "← العودة للمحادثات" : "← Back to chats"}
        </Link>
      </div>
      {loaded.error ? (
        <div style={{ marginBottom: 16, padding: 14, background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 12, color: "#991b1b", fontWeight: 800 }}>
          {isAr ? "تعذر قراءة الرسائل." : "Could not load messages."} {loaded.error}
        </div>
      ) : loaded.rows.length === 0 ? (
        <AdminEmptyState isAr={isAr} />
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={adminTableStyle}>
            <thead>
              <tr>
                <th style={adminThStyle}>{isAr ? "المرسل" : "Sender"}</th>
                <th style={adminThStyle}>{isAr ? "الرسالة" : "Message"}</th>
                <th style={adminThStyle}>{isAr ? "التاريخ" : "Date"}</th>
                <th style={adminThStyle}>{isAr ? "إجراء" : "Action"}</th>
              </tr>
            </thead>
            <tbody>
              {loaded.rows.map((r) => (
                <tr key={r.id}>
                  <td style={adminTdStyle}>{r.sender_role || "—"}</td>
                  <td style={adminTdStyle}>
                    <div>{r.content || "—"}</div>
                    {r.media_url ? (
                      <a href={r.media_url} style={{ fontSize: 12 }}>{isAr ? "مرفق" : "Attachment"}</a>
                    ) : null}
                  </td>
                  <td style={adminTdStyle}>{fmtAdminDate(locale, r.created_at)}</td>
                  <td style={adminTdStyle}>
                    {String(r.moderation_status || "").toLowerCase() === "removed" ? (
                      isAr ? "محذوفة" : "Removed"
                    ) : (
                      <AdminActionButton
                        action={remove}
                        fields={{ id: r.id }}
                        label={isAr ? "حذف الرسالة" : "Remove"}
                        tone="danger"
                        confirmText={isAr ? "حذف هذه الرسالة من المحادثة؟" : "Remove this message?"}
                      />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminPageShell>
  );
}
