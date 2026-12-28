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
import { deleteGalleryPost, setGalleryModeration } from "@/lib/admin-content";
import { supabaseServer } from "@/lib/supabaseServer";
import { localeHref } from "@/lib/locales";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Row = {
  id: string;
  image_url: string | null;
  caption: string | null;
  user_name: string | null;
  likes_count: number | null;
  moderation_status: string | null;
  created_at: string | null;
};

async function signImage(url: string | null) {
  const key = String(url || "");
  if (!key) return "";
  if (/^https?:\/\//i.test(key)) return key;
  try {
    const { data, error } = await supabaseServer.storage.from("images").createSignedUrl(key, 900);
    if (!error && data?.signedUrl) return data.signedUrl;
  } catch {}
  return key;
}

export default async function AdminGalleryPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale, isAr } = await requireAdminLocale(params);
  let loaded = await safeRowsResult<Row>(
    `SELECT id::text AS id, image_url, caption, user_name, likes_count,
            moderation_status, created_at::text AS created_at
     FROM gallery_posts
     ORDER BY created_at DESC NULLS LAST
     LIMIT 100`
  );
  if (loaded.error) {
    loaded = await safeRowsResult<Row>(
      `SELECT id::text AS id, image_url, caption, user_name, likes_count,
              NULL::text AS moderation_status, created_at::text AS created_at
       FROM gallery_posts
       ORDER BY created_at DESC NULLS LAST
       LIMIT 100`
    );
  }

  const rows = await Promise.all(
    loaded.rows.map(async (row) => ({ ...row, image_url: await signImage(row.image_url) }))
  );

  async function moderate(formData: FormData) {
    "use server";
    await requireAdminAction();
    await setGalleryModeration(String(formData.get("id") || ""), String(formData.get("status") || ""));
    revalidatePath(localeHref(locale, "/admin/gallery"));
    revalidatePath("/gallery");
    revalidatePath("/ar/gallery");
    revalidatePath("/en/gallery");
  }

  async function remove(formData: FormData) {
    "use server";
    await requireAdminAction();
    await deleteGalleryPost(String(formData.get("id") || ""));
    revalidatePath(localeHref(locale, "/admin/gallery"));
    revalidatePath("/gallery");
    revalidatePath("/ar/gallery");
    revalidatePath("/en/gallery");
  }

  return (
    <AdminPageShell
      locale={locale}
      title={isAr ? "إدارة المعرض" : "Gallery"}
      subtitle={isAr ? "إخفاء أو حذف منشورات الصور" : "Hide or delete photo posts"}
    >
      {loaded.error ? (
        <div style={{ marginBottom: 16, padding: 14, background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 12, color: "#991b1b", fontWeight: 800 }}>
          {isAr ? "تعذر قراءة المعرض." : "Could not load gallery."} {loaded.error}
        </div>
      ) : rows.length === 0 ? (
        <AdminEmptyState isAr={isAr} />
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={adminTableStyle}>
            <thead>
              <tr>
                <th style={adminThStyle}>{isAr ? "الصورة" : "Photo"}</th>
                <th style={adminThStyle}>{isAr ? "التعليق" : "Caption"}</th>
                <th style={adminThStyle}>{isAr ? "المستخدم" : "User"}</th>
                <th style={adminThStyle}>{isAr ? "الإعجابات" : "Likes"}</th>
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
                    <td style={adminTdStyle}>
                      {r.image_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={r.image_url} alt="" style={{ width: 72, height: 72, objectFit: "cover", borderRadius: 8 }} />
                      ) : (
                        "—"
                      )}
                    </td>
                    <td style={adminTdStyle}>{(r.caption || "—").slice(0, 80)}</td>
                    <td style={adminTdStyle}>{r.user_name || "—"}</td>
                    <td style={adminTdStyle}>{r.likes_count ?? 0}</td>
                    <td style={adminTdStyle}>{r.moderation_status || (isAr ? "ظاهر" : "visible")}</td>
                    <td style={adminTdStyle}>{fmtAdminDate(locale, r.created_at)}</td>
                    <td style={adminTdStyle}>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {hidden ? (
                          <AdminActionButton action={moderate} fields={{ id: r.id, status: "approved" }} label={isAr ? "إظهار" : "Show"} tone="ok" />
                        ) : (
                          <AdminActionButton action={moderate} fields={{ id: r.id, status: "rejected" }} label={isAr ? "إخفاء" : "Hide"} tone="warn" />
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
