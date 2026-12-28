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
import { deleteCommunityPost, setCommunityModeration } from "@/lib/admin-content";
import { localeHref } from "@/lib/locales";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Row = {
  id: string;
  type: string | null;
  title: string | null;
  city_label: string | null;
  moderation_status: string | null;
  created_at: string | null;
};

export default async function AdminCommunityPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale, isAr } = await requireAdminLocale(params);
  const loaded = await safeRowsResult<Row>(
    `SELECT id::text AS id, type, title, city_label, moderation_status, created_at::text AS created_at
     FROM community_posts
     ORDER BY created_at DESC
     LIMIT 100`
  );
  const rows = loaded.rows;

  async function moderate(formData: FormData) {
    "use server";
    await requireAdminAction();
    await setCommunityModeration(String(formData.get("id") || ""), String(formData.get("status") || ""));
    revalidatePath(localeHref(locale, "/admin/community"));
    revalidatePath(localeHref(locale, "/admin/fazaa"));
    revalidatePath("/community");
  }

  async function remove(formData: FormData) {
    "use server";
    await requireAdminAction();
    await deleteCommunityPost(String(formData.get("id") || ""));
    revalidatePath(localeHref(locale, "/admin/community"));
    revalidatePath(localeHref(locale, "/admin/fazaa"));
    revalidatePath("/community");
  }

  return (
    <AdminPageShell
      locale={locale}
      title={isAr ? "إدارة المجتمع" : "Community"}
      subtitle={isAr ? "اعتماد المنشورات أو إخفاؤها أو حذفها" : "Approve, hide, or delete posts"}
    >
      {loaded.error ? (
        <div style={{ marginBottom: 16, padding: 14, background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 12, color: "#991b1b", fontWeight: 800 }}>
          {isAr ? "تعذر قراءة منشورات المجتمع." : "Could not load community posts."} {loaded.error}
        </div>
      ) : rows.length === 0 ? (
        <AdminEmptyState isAr={isAr} />
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={adminTableStyle}>
            <thead>
              <tr>
                <th style={adminThStyle}>{isAr ? "النوع" : "Type"}</th>
                <th style={adminThStyle}>{isAr ? "العنوان" : "Title"}</th>
                <th style={adminThStyle}>{isAr ? "المدينة" : "City"}</th>
                <th style={adminThStyle}>{isAr ? "المراجعة" : "Moderation"}</th>
                <th style={adminThStyle}>{isAr ? "التاريخ" : "Date"}</th>
                <th style={adminThStyle}>{isAr ? "إجراء" : "Action"}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const hidden = ["rejected", "removed", "hidden"].includes(String(r.moderation_status || "").toLowerCase());
                return (
                  <tr key={r.id}>
                    <td style={adminTdStyle}>{r.type || "—"}</td>
                    <td style={adminTdStyle}>{r.title || "—"}</td>
                    <td style={adminTdStyle}>{r.city_label || "—"}</td>
                    <td style={adminTdStyle}>{r.moderation_status || "—"}</td>
                    <td style={adminTdStyle}>{fmtAdminDate(locale, r.created_at)}</td>
                    <td style={adminTdStyle}>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {hidden ? (
                          <AdminActionButton action={moderate} fields={{ id: r.id, status: "approved" }} label={isAr ? "إظهار" : "Show"} tone="ok" />
                        ) : (
                          <>
                            <AdminActionButton action={moderate} fields={{ id: r.id, status: "approved" }} label={isAr ? "اعتماد" : "Approve"} tone="ok" />
                            <AdminActionButton action={moderate} fields={{ id: r.id, status: "rejected" }} label={isAr ? "إخفاء" : "Hide"} tone="warn" />
                          </>
                        )}
                        <AdminActionButton
                          action={remove}
                          fields={{ id: r.id }}
                          label={isAr ? "حذف" : "Delete"}
                          tone="danger"
                          confirmText={isAr ? "حذف هذا المنشور نهائياً؟" : "Delete this post permanently?"}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </AdminPageShell>
  );
}
