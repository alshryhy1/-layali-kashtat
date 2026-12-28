import Link from "next/link";
import {
  AdminPageShell,
  AdminEmptyState,
  adminTableStyle,
  adminThStyle,
  adminTdStyle,
} from "@/components/AdminPageShell";
import { requireAdminLocale, fmtAdminDate } from "@/lib/admin-auth-page";
import { safeRowsResult } from "@/lib/admin-portal-data";
import { localeHref } from "@/lib/locales";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Row = {
  id: string;
  customer_id: string | null;
  provider_id: string | null;
  created_at: string | null;
  updated_at: string | null;
};

export default async function AdminChatsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale, isAr } = await requireAdminLocale(params);

  const loaded = await safeRowsResult<Row>(
    `SELECT id::text AS id,
            customer_id::text AS customer_id,
            provider_id::text AS provider_id,
            created_at::text AS created_at,
            updated_at::text AS updated_at
     FROM conversations
     ORDER BY COALESCE(updated_at, created_at) DESC NULLS LAST
     LIMIT 100`
  );
  const rows = loaded.rows;

  return (
    <AdminPageShell
      locale={locale}
      title={isAr ? "إدارة المحادثات" : "Chats"}
      subtitle={isAr ? "فتح المحادثة وقراءة الرسائل وحذف المخالف منها" : "Open a conversation, read messages, and remove violations"}
    >
      {loaded.error ? (
        <div style={{ marginBottom: 16, padding: 14, background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 12, color: "#991b1b", fontWeight: 800 }}>
          {isAr ? "تعذر قراءة المحادثات." : "Could not load conversations."} {loaded.error}
        </div>
      ) : rows.length === 0 ? (
        <AdminEmptyState isAr={isAr} />
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={adminTableStyle}>
            <thead>
              <tr>
                <th style={adminThStyle}>{isAr ? "المحادثة" : "Conversation"}</th>
                <th style={adminThStyle}>{isAr ? "عميل" : "Customer"}</th>
                <th style={adminThStyle}>{isAr ? "مقدّم" : "Provider"}</th>
                <th style={adminThStyle}>{isAr ? "آخر تحديث" : "Updated"}</th>
                <th style={adminThStyle}>{isAr ? "إجراء" : "Action"}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td style={adminTdStyle}>{r.id}</td>
                  <td style={adminTdStyle}>{r.customer_id || "—"}</td>
                  <td style={adminTdStyle}>{r.provider_id || "—"}</td>
                  <td style={adminTdStyle}>{fmtAdminDate(locale, r.updated_at || r.created_at)}</td>
                  <td style={adminTdStyle}>
                    <Link href={localeHref(locale, `/admin/chats/${r.id}`)} style={{ fontWeight: 800, color: "#0f172a" }}>
                      {isAr ? "فتح" : "Open"}
                    </Link>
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
