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
import { deleteService, setServiceActive, setServiceModeration } from "@/lib/admin-content";
import { localeHref } from "@/lib/locales";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Row = {
  id: string;
  title: string | null;
  is_active: boolean | null;
  moderation_status: string | null;
  starting_price: string | null;
  created_at: string | null;
};

export default async function AdminServicesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale, isAr } = await requireAdminLocale(params);
  let loaded = await safeRowsResult<Row>(
    `SELECT id::text AS id, title, is_active, moderation_status,
            starting_price::text AS starting_price,
            created_at::text AS created_at
     FROM provider_services
     ORDER BY created_at DESC NULLS LAST
     LIMIT 100`
  );
  if (loaded.error) {
    loaded = await safeRowsResult<Row>(
      `SELECT id::text AS id, title, is_active, moderation_status,
              NULL::text AS starting_price,
              created_at::text AS created_at
       FROM provider_services
       ORDER BY created_at DESC NULLS LAST
       LIMIT 100`
    );
  }
  const rows = loaded.rows;

  async function moderate(formData: FormData) {
    "use server";
    await requireAdminAction();
    await setServiceModeration(String(formData.get("id") || ""), String(formData.get("status") || ""));
    revalidatePath(localeHref(locale, "/admin/services"));
    revalidatePath(localeHref(locale, "/admin/moderation"));
  }

  async function toggle(formData: FormData) {
    "use server";
    await requireAdminAction();
    await setServiceActive(String(formData.get("id") || ""), String(formData.get("active") || "") === "1");
    revalidatePath(localeHref(locale, "/admin/services"));
  }

  async function remove(formData: FormData) {
    "use server";
    await requireAdminAction();
    await deleteService(String(formData.get("id") || ""));
    revalidatePath(localeHref(locale, "/admin/services"));
    revalidatePath(localeHref(locale, "/admin/moderation"));
  }

  return (
    <AdminPageShell
      locale={locale}
      title={isAr ? "إدارة الخدمات" : "Services"}
      subtitle={isAr ? "اعتماد الخدمات أو إيقافها أو حذفها" : "Approve, pause, or delete services"}
    >
      {loaded.error ? (
        <div style={{ marginBottom: 16, padding: 14, background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 12, color: "#991b1b", fontWeight: 800 }}>
          {isAr ? "تعذر قراءة الخدمات." : "Could not load services."} {loaded.error}
        </div>
      ) : rows.length === 0 ? (
        <AdminEmptyState isAr={isAr} />
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={adminTableStyle}>
            <thead>
              <tr>
                <th style={adminThStyle}>{isAr ? "العنوان" : "Title"}</th>
                <th style={adminThStyle}>{isAr ? "الحالة" : "Active"}</th>
                <th style={adminThStyle}>{isAr ? "المراجعة" : "Moderation"}</th>
                <th style={adminThStyle}>{isAr ? "السعر" : "Price"}</th>
                <th style={adminThStyle}>{isAr ? "التاريخ" : "Date"}</th>
                <th style={adminThStyle}>{isAr ? "إجراء" : "Action"}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td style={adminTdStyle}>{r.title || r.id}</td>
                  <td style={adminTdStyle}>{r.is_active ? (isAr ? "نشط" : "Active") : isAr ? "متوقف" : "Off"}</td>
                  <td style={adminTdStyle}>{r.moderation_status || "—"}</td>
                  <td style={adminTdStyle}>{r.starting_price || "—"}</td>
                  <td style={adminTdStyle}>{fmtAdminDate(locale, r.created_at)}</td>
                  <td style={adminTdStyle}>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      <AdminActionButton action={moderate} fields={{ id: r.id, status: "approved" }} label={isAr ? "اعتماد" : "Approve"} tone="ok" />
                      <AdminActionButton action={moderate} fields={{ id: r.id, status: "rejected" }} label={isAr ? "رفض" : "Reject"} tone="warn" />
                      <AdminActionButton
                        action={toggle}
                        fields={{ id: r.id, active: r.is_active ? "0" : "1" }}
                        label={r.is_active ? (isAr ? "إيقاف" : "Pause") : isAr ? "تشغيل" : "Activate"}
                      />
                      <AdminActionButton
                        action={remove}
                        fields={{ id: r.id }}
                        label={isAr ? "حذف" : "Delete"}
                        tone="danger"
                        confirmText={isAr ? "حذف هذه الخدمة؟ إذا تعذر الحذف ستُوقف." : "Delete this service? If delete fails it will be paused."}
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
