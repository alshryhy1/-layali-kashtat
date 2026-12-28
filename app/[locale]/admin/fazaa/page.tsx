import Link from "next/link";
import { revalidatePath } from "next/cache";
import {
  AdminPageShell,
  AdminEmptyState,
  adminTableStyle,
  adminThStyle,
  adminTdStyle,
  adminCardStyle,
} from "@/components/AdminPageShell";
import AdminActionButton from "@/components/AdminActionButton";
import { requireAdminAction, requireAdminLocale, fmtAdminDate } from "@/lib/admin-auth-page";
import { safeRowsResult } from "@/lib/admin-portal-data";
import { listAdminCustomerRequests } from "@/lib/admin-customer-requests";
import { deleteCommunityPost, setCommunityModeration } from "@/lib/admin-content";
import { localeHref } from "@/lib/locales";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type HelpRow = {
  id: string;
  title: string | null;
  body: string | null;
  city_label: string | null;
  moderation_status: string | null;
  created_at: string | null;
};

export default async function AdminFazaaPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale, isAr } = await requireAdminLocale(params);

  const helpResult = await safeRowsResult<HelpRow>(
    `SELECT id::text AS id, title, body, city_label, moderation_status, created_at::text AS created_at
     FROM community_posts
     WHERE type = 'help_request'
     ORDER BY created_at DESC
     LIMIT 50`
  );
  const help = helpResult.rows;

  let requests: Awaited<ReturnType<typeof listAdminCustomerRequests>> = [];
  let requestError = "";
  try {
    requests = await listAdminCustomerRequests({ limit: 20 });
  } catch (e) {
    requestError = e instanceof Error ? e.message : String(e);
  }
  const loadError = helpResult.error || requestError;

  async function moderate(formData: FormData) {
    "use server";
    await requireAdminAction();
    await setCommunityModeration(String(formData.get("id") || ""), String(formData.get("status") || ""));
    revalidatePath(localeHref(locale, "/admin/fazaa"));
    revalidatePath(localeHref(locale, "/admin/community"));
  }

  async function remove(formData: FormData) {
    "use server";
    await requireAdminAction();
    await deleteCommunityPost(String(formData.get("id") || ""));
    revalidatePath(localeHref(locale, "/admin/fazaa"));
    revalidatePath(localeHref(locale, "/admin/community"));
  }

  return (
    <AdminPageShell
      locale={locale}
      title={isAr ? "إدارة الفزعات / الطلبات" : "Help & Requests"}
      subtitle={isAr ? "اعتماد الفزعات أو إخفاؤها، ومتابعة طلبات العملاء" : "Moderate help posts and review customer requests"}
    >
      {loadError ? (
        <div style={{ marginBottom: 16, padding: 14, background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 12, color: "#991b1b", fontWeight: 800 }}>
          {isAr ? "تعذر قراءة الفزعات أو الطلبات." : "Could not load help posts or requests."} {loadError}
        </div>
      ) : null}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginBottom: 20 }}>
        <Link href={localeHref(locale, "/admin/requests")} style={{ ...adminCardStyle, flex: "1 1 220px" }}>
          <div style={{ fontSize: 28 }}>🛒</div>
          <div style={{ fontWeight: 900 }}>{isAr ? "لوحة طلبات العملاء" : "Customer requests board"}</div>
          <div style={{ fontSize: 13, color: "#64748b" }}>
            {isAr ? "قبول / رفض / حذف — الواجهة الكاملة" : "Approve / reject / delete — full UI"}
          </div>
        </Link>
        <Link href={localeHref(locale, "/admin/community")} style={{ ...adminCardStyle, flex: "1 1 220px" }}>
          <div style={{ fontSize: 28 }}>📝</div>
          <div style={{ fontWeight: 900 }}>{isAr ? "كل منشورات المجتمع" : "All community posts"}</div>
        </Link>
      </div>

      <h2 style={{ fontSize: 16, fontWeight: 900, marginBottom: 10 }}>
        {isAr ? "فزعات المجتمع الأخيرة" : "Recent community help posts"}
      </h2>
      {help.length === 0 ? (
        <AdminEmptyState isAr={isAr} />
      ) : (
        <div style={{ overflowX: "auto", marginBottom: 28 }}>
          <table style={adminTableStyle}>
            <thead>
              <tr>
                <th style={adminThStyle}>{isAr ? "العنوان" : "Title"}</th>
                <th style={adminThStyle}>{isAr ? "المدينة" : "City"}</th>
                <th style={adminThStyle}>{isAr ? "المراجعة" : "Moderation"}</th>
                <th style={adminThStyle}>{isAr ? "التاريخ" : "Date"}</th>
                <th style={adminThStyle}>{isAr ? "إجراء" : "Action"}</th>
              </tr>
            </thead>
            <tbody>
              {help.map((r) => {
                const hidden = ["rejected", "removed", "hidden"].includes(String(r.moderation_status || "").toLowerCase());
                return (
                  <tr key={r.id}>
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
                          confirmText={isAr ? "حذف هذه الفزعة نهائياً؟" : "Delete this help post permanently?"}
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

      <h2 style={{ fontSize: 16, fontWeight: 900, marginBottom: 10 }}>
        {isAr ? "أحدث طلبات العملاء" : "Latest customer requests"}
      </h2>
      {requests.length === 0 ? (
        <AdminEmptyState isAr={isAr} />
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={adminTableStyle}>
            <thead>
              <tr>
                <th style={adminThStyle}>{isAr ? "الاسم" : "Name"}</th>
                <th style={adminThStyle}>{isAr ? "الخدمة" : "Service"}</th>
                <th style={adminThStyle}>{isAr ? "الحالة" : "Status"}</th>
                <th style={adminThStyle}>{isAr ? "المرجع" : "Ref"}</th>
                <th style={adminThStyle}>{isAr ? "التاريخ" : "Date"}</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((r) => (
                <tr key={r.id}>
                  <td style={adminTdStyle}>{r.name || "—"}</td>
                  <td style={adminTdStyle}>{r.service_type || "—"}</td>
                  <td style={adminTdStyle}>{r.status || "—"}</td>
                  <td style={adminTdStyle}>{r.ref || "—"}</td>
                  <td style={adminTdStyle}>{fmtAdminDate(locale, r.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminPageShell>
  );
}
