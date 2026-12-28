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
import { deleteHarajItem, setHarajHidden } from "@/lib/admin-content";
import { localeHref } from "@/lib/locales";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Row = {
  id: string;
  title: string | null;
  price: string | null;
  city: string | null;
  admin_hidden: boolean | null;
  created_at: string | null;
};

export default async function AdminHarajPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale, isAr } = await requireAdminLocale(params);
  let loaded = await safeRowsResult<Row>(
    `SELECT id::text AS id, title, price::text AS price, city::text AS city,
            COALESCE(admin_hidden, false) AS admin_hidden,
            created_at::text AS created_at
     FROM haraj_items
     ORDER BY created_at DESC NULLS LAST
     LIMIT 100`
  );
  if (loaded.error) {
    loaded = await safeRowsResult<Row>(
      `SELECT id::text AS id, title, price::text AS price, city::text AS city,
              false AS admin_hidden, created_at::text AS created_at
       FROM haraj_items
       ORDER BY created_at DESC NULLS LAST
       LIMIT 100`
    );
  }
  if (loaded.error) {
    loaded = await safeRowsResult<Row>(
      `SELECT id::text AS id, title, NULL::text AS price, NULL::text AS city,
              false AS admin_hidden, created_at::text AS created_at
       FROM haraj_items
       ORDER BY created_at DESC NULLS LAST
       LIMIT 100`
    );
  }
  const rows = loaded.rows;

  async function hide(formData: FormData) {
    "use server";
    await requireAdminAction();
    await setHarajHidden(String(formData.get("id") || ""), String(formData.get("hidden") || "") === "1");
    revalidatePath(localeHref(locale, "/admin/haraj"));
    revalidatePath("/haraj");
  }

  async function remove(formData: FormData) {
    "use server";
    await requireAdminAction();
    await deleteHarajItem(String(formData.get("id") || ""));
    revalidatePath(localeHref(locale, "/admin/haraj"));
    revalidatePath("/haraj");
  }

  return (
    <AdminPageShell
      locale={locale}
      title={isAr ? "إدارة الحراج" : "Haraj"}
      subtitle={isAr ? "إخفاء أو حذف إعلانات السوق" : "Hide or delete marketplace listings"}
    >
      {loaded.error ? (
        <div style={{ marginBottom: 16, padding: 14, background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 12, color: "#991b1b", fontWeight: 800 }}>
          {isAr ? "تعذر قراءة الحراج." : "Could not load listings."} {loaded.error}
        </div>
      ) : rows.length === 0 ? (
        <AdminEmptyState isAr={isAr} />
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={adminTableStyle}>
            <thead>
              <tr>
                <th style={adminThStyle}>{isAr ? "العنوان" : "Title"}</th>
                <th style={adminThStyle}>{isAr ? "السعر" : "Price"}</th>
                <th style={adminThStyle}>{isAr ? "المدينة" : "City"}</th>
                <th style={adminThStyle}>{isAr ? "الظهور" : "Visibility"}</th>
                <th style={adminThStyle}>{isAr ? "التاريخ" : "Date"}</th>
                <th style={adminThStyle}>{isAr ? "إجراء" : "Action"}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td style={adminTdStyle}>{r.title || r.id}</td>
                  <td style={adminTdStyle}>{r.price || "—"}</td>
                  <td style={adminTdStyle}>{r.city || "—"}</td>
                  <td style={adminTdStyle}>{r.admin_hidden ? (isAr ? "مخفي" : "Hidden") : isAr ? "ظاهر" : "Visible"}</td>
                  <td style={adminTdStyle}>{fmtAdminDate(locale, r.created_at)}</td>
                  <td style={adminTdStyle}>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      <AdminActionButton
                        action={hide}
                        fields={{ id: r.id, hidden: r.admin_hidden ? "0" : "1" }}
                        label={r.admin_hidden ? (isAr ? "إظهار" : "Show") : isAr ? "إخفاء" : "Hide"}
                        tone={r.admin_hidden ? "ok" : "warn"}
                      />
                      <AdminActionButton
                        action={remove}
                        fields={{ id: r.id }}
                        label={isAr ? "حذف" : "Delete"}
                        tone="danger"
                        confirmText={isAr ? "حذف هذا الإعلان نهائياً؟" : "Delete this listing permanently?"}
                      />
                    </div>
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
