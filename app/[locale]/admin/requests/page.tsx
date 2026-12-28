import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { verifyAdminSession } from "@/lib/auth-admin";
import { requireAdminAction } from "@/lib/admin-auth-page";
import LanguageSwitcher from "@/components/LanguageSwitcher";

import AdminRefSearchBox from "@/components/AdminRefSearchBox";
import AdminLogoutButton from "@/components/AdminLogoutButton";
import AdminStatusButtons from "@/components/AdminStatusButtons";
import AdminNewRequestNotifier from "@/components/AdminNewRequestNotifier";
import DeleteRequestButton from "@/components/DeleteRequestButton";
import { localeHref } from "@/lib/locales";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Row = {
  id: string;
  name: string | null;
  phone: string | null;
  service_type: string | null;
  city: string | null;
  status: string | null;
  ref: string | null;
  created_at: string | null;
  mail_ok: boolean | null;
  mail_error: string | null;
};

type Locale = "ar" | "en";



function asLocale(v: any): Locale {
  return String(v || "").toLowerCase() === "en" ? "en" : "ar";
}

// removed unused sign and verifyAdminSession helpers

function toRef(ref: string | null) {
  return String(ref || "—");
}

function statusLabel(locale: Locale, s: string) {
  const v = (s || "pending").toLowerCase();
  if (locale === "en") return v;
  if (v === "approved") return "مقبول";
  if (v === "rejected") return "مرفوض";
  return "انتظار";
}

function fmt(locale: Locale, v: string | null) {
  if (!v) return "—";
  return new Date(v).toLocaleString(locale === "ar" ? "ar-SA" : "en-US");
}

/* ================== الصفحة ================== */
export default async function AdminRequestsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ ref?: string; status?: string; sort?: string }>;
}) {
  const p = await params;
  await searchParams;

  const locale: Locale = asLocale(p?.locale);
  const isAr = locale === "ar";

  const token = (await cookies()).get("kashtat_admin")?.value;
  if (!verifyAdminSession(token)) redirect(localeHref(locale, "/admin/login"));

  // عرض طلبات العملاء (customer_requests)
  let rows: Row[] = [];
  let loadError = "";
  try {
    try {
      const r = await db.query(
        `SELECT cr.id::text AS id,
                COALESCE(p.name, NULLIF(TRIM(COALESCE(cr.notes, '')), ''), cr.email, cr.id::text) AS name,
                COALESCE(p.phone::text, cr.phone) AS phone,
                cr.service_type,
                COALESCE(c.name::text, cr.city) AS city,
                cr.status,
                COALESCE(cr.ref, cr.id::text) AS ref,
                cr.created_at::text AS created_at,
                NULL::boolean AS mail_ok,
                NULL::text AS mail_error
         FROM customer_requests cr
         LEFT JOIN profiles p ON p.id = cr.customer_id
         LEFT JOIN cities c ON c.id = cr.city_id
         ORDER BY cr.created_at DESC
         LIMIT 200`
      );
      rows = r.rows as Row[];
    } catch {
      const r = await db.query(
        `SELECT cr.id::text AS id,
                COALESCE(NULLIF(TRIM(COALESCE(cr.notes, '')), ''), cr.email, cr.id::text) AS name,
                cr.phone::text AS phone,
                cr.service_type,
                cr.city::text AS city,
                cr.status,
                COALESCE(cr.ref, cr.id::text) AS ref,
                cr.created_at::text AS created_at,
                NULL::boolean AS mail_ok,
                NULL::text AS mail_error
         FROM customer_requests cr
         ORDER BY cr.created_at DESC
         LIMIT 200`
      );
      rows = r.rows as Row[];
    }
  } catch (e) {
    loadError = e instanceof Error ? e.message : String(e);
    rows = [];
  }

  async function updateStatus(formData: FormData) {
    "use server";
    await requireAdminAction();
    const id = String(formData.get("id") || "");
    const status = String(formData.get("status") || "");
    if (!id) return;
    await db.query("UPDATE customer_requests SET status = $2 WHERE id = $1::bigint", [id, status]);
    revalidatePath(localeHref(locale, "/admin/requests"));
  }

  async function deleteRequest(formData: FormData) {
    "use server";
    await requireAdminAction();
    const id = String(formData.get("id") || "");
    if (!id) return;
    await db.query("DELETE FROM customer_requests WHERE id = $1::bigint", [id]);
    revalidatePath(localeHref(locale, "/admin/requests"));
  }

  return (
    <main className="admin-page" style={{ padding: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <Link href={localeHref(locale, "/admin/portal")} style={{ fontSize: 14, color: "#666", textDecoration: "none" }}>
          ← {isAr ? "العودة للقائمة الرئيسية" : "Back to Portal"}
        </Link>
        <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
          <LanguageSwitcher locale={locale} />
          <AdminLogoutButton locale={locale} />
        </div>
      </div>

      <div className="top" style={{ marginBottom: 32 }}>
        <h1>{isAr ? "لوحة الطلبات" : "Requests"}</h1>
      </div>

      {loadError ? (
        <div
          style={{
            marginBottom: 16,
            padding: 14,
            background: "#fef2f2",
            border: "1px solid #fecaca",
            borderRadius: 12,
            color: "#991b1b",
            fontWeight: 800,
          }}
        >
          {isAr ? "تعذر قراءة الطلبات." : "Could not load requests."} {loadError}
        </div>
      ) : null}

      <AdminNewRequestNotifier locale={locale} />

      <AdminRefSearchBox locale={locale} />

      {/* ===== Desktop Table ===== */}
      <div className="desktop">
        <table>
          <thead>
            <tr>
              <th>الاسم</th>
              <th>الجوال</th>
              <th>الخدمة</th>
              <th>المدينة</th>
              <th>الحالة</th>
              <th>المرجع</th>
              <th>البريد</th>
              <th>تغيير</th>
              <th>التاريخ</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.name}</td>
                <td>{r.phone}</td>
                <td>{r.service_type}</td>
                <td>{r.city}</td>
                <td>{statusLabel(locale, r.status || "")}</td>
                <td>{toRef(r.ref)}</td>
                <td>
                  {r.mail_ok === null ? "—" : r.mail_ok ? "نجح" : "فشل"}
                </td>
                <td>
                  <AdminStatusButtons
                    locale={locale}
                    id={r.id}
                    currentStatus={r.status || "pending"}
                    action={updateStatus}
                  />
                  <DeleteRequestButton id={r.id} deleteAction={deleteRequest} />
                </td>
                <td>{fmt(locale, r.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ===== Mobile Cards ===== */}
      <div className="mobile">
        {rows.map((r) => (
          <div key={r.id} className="card">
            <div className="row">
              <strong>{r.name}</strong>
              <span>{toRef(r.id)}</span>
            </div>
            <div className="muted">{r.phone}</div>
            <div className="muted">
              {r.city} — {r.service_type}
            </div>
            <div className="badge">{statusLabel(locale, r.status || "")}</div>
            <AdminStatusButtons
              locale={locale}
              id={r.id}
              currentStatus={r.status || "pending"}
              action={updateStatus}
            />
            <div style={{ marginTop: 8 }}>
              <DeleteRequestButton id={r.id} deleteAction={deleteRequest} />
            </div>
          </div>
        ))}
      </div>

      <style>{`
        .desktop { display:block }
        .mobile { display:none }

        @media (max-width:768px){
          .desktop{ display:none }
          .mobile{ display:grid; gap:12px }
        }

        table{ width:100%; border-collapse:collapse }
        th,td{ padding:10px; border-bottom:1px solid #eee }

        .card{
          background:#fff;
          border-radius:14px;
          padding:12px;
          box-shadow:0 6px 16px rgba(0,0,0,.06)
        }
        .row{ display:flex; justify-content:space-between }
        .muted{ font-size:13px; color:#666 }
        .badge{
          display:inline-block;
          margin:6px 0;
          padding:4px 10px;
          border-radius:999px;
          border:1px solid #ddd;
          font-weight:900;
          font-size:12px;
        }
      `}</style>
    </main>
  );
}
