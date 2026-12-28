import { db } from "@/lib/db";

export type AdminCustomerRequest = {
  id: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  service_type: string | null;
  city: string | null;
  status: string | null;
  ref: string | null;
  notes: string | null;
  created_at: string | null;
};

type ListOpts = {
  limit?: number;
  pendingOnly?: boolean;
  ref?: string;
};

async function columnSet(table: string): Promise<Set<string>> {
  try {
    const res = await db.query(
      `SELECT column_name
       FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = $1`,
      [table]
    );
    return new Set((res.rows || []).map((row) => String(row.column_name)));
  } catch {
    return new Set();
  }
}

function col(cols: Set<string>, name: string, alias: string, fallback = "NULL::text") {
  return cols.has(name) ? `${alias}.${name}::text` : fallback;
}

function buildListSql(
  requestCols: Set<string>,
  profileCols: Set<string>,
  cityCols: Set<string>,
  opts: ListOpts
) {
  const canJoinProfiles = requestCols.has("customer_id") && profileCols.has("id");
  const canJoinCities =
    requestCols.has("city_id") && cityCols.has("id") && cityCols.has("name");

  const nameParts: string[] = [];
  if (canJoinProfiles && profileCols.has("name")) nameParts.push("NULLIF(TRIM(p.name::text), '')");
  if (requestCols.has("notes")) nameParts.push("NULLIF(TRIM(cr.notes::text), '')");
  if (requestCols.has("email")) nameParts.push("NULLIF(TRIM(cr.email::text), '')");
  if (canJoinProfiles && profileCols.has("email")) nameParts.push("NULLIF(TRIM(p.email::text), '')");
  nameParts.push("cr.id::text");

  const phoneParts: string[] = [];
  if (canJoinProfiles && profileCols.has("phone")) phoneParts.push("NULLIF(TRIM(p.phone::text), '')");
  if (requestCols.has("phone")) phoneParts.push("NULLIF(TRIM(cr.phone::text), '')");
  phoneParts.push("NULL");

  const cityParts: string[] = [];
  if (canJoinCities) cityParts.push("NULLIF(TRIM(c.name::text), '')");
  if (requestCols.has("city")) cityParts.push("NULLIF(TRIM(cr.city::text), '')");
  cityParts.push("NULL");

  const emailParts: string[] = [];
  if (requestCols.has("email")) emailParts.push("NULLIF(TRIM(cr.email::text), '')");
  if (canJoinProfiles && profileCols.has("email")) emailParts.push("NULLIF(TRIM(p.email::text), '')");
  emailParts.push("NULL");

  const refExpr = requestCols.has("ref") ? "COALESCE(NULLIF(TRIM(cr.ref::text), ''), cr.id::text)" : "cr.id::text";

  const where: string[] = [];
  const params: unknown[] = [];
  if (opts.pendingOnly && requestCols.has("status")) {
    where.push(`lower(COALESCE(cr.status::text, 'pending')) IN ('pending','new','open')`);
  }
  const ref = String(opts.ref || "").trim();
  if (ref) {
    params.push(ref);
    if (requestCols.has("ref")) {
      where.push(`(cr.id::text = $${params.length} OR cr.ref::text = $${params.length})`);
    } else {
      where.push(`cr.id::text = $${params.length}`);
    }
  }

  const limit = Math.min(Math.max(Number(opts.limit || 200), 1), 500);
  params.push(limit);

  const sql = `
    SELECT cr.id::text AS id,
           COALESCE(${nameParts.join(", ")}) AS name,
           COALESCE(${phoneParts.join(", ")}) AS phone,
           COALESCE(${emailParts.join(", ")}) AS email,
           ${col(requestCols, "service_type", "cr")} AS service_type,
           COALESCE(${cityParts.join(", ")}) AS city,
           ${col(requestCols, "status", "cr")} AS status,
           ${refExpr} AS ref,
           ${col(requestCols, "notes", "cr")} AS notes,
           ${requestCols.has("created_at") ? "cr.created_at::text" : "NULL::text"} AS created_at
    FROM customer_requests cr
    ${canJoinProfiles ? "LEFT JOIN profiles p ON p.id::text = cr.customer_id::text" : ""}
    ${canJoinCities ? "LEFT JOIN cities c ON c.id::text = cr.city_id::text" : ""}
    ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
    ORDER BY ${requestCols.has("created_at") ? "cr.created_at DESC NULLS LAST" : "cr.id DESC"}
    LIMIT $${params.length}
  `;

  return { sql, params };
}

async function listWithKnownColumns(opts: ListOpts): Promise<AdminCustomerRequest[]> {
  const [requestCols, profileCols, cityCols] = await Promise.all([
    columnSet("customer_requests"),
    columnSet("profiles"),
    columnSet("cities"),
  ]);
  if (!requestCols.has("id")) {
    throw new Error("customer_requests.id is missing");
  }
  const { sql, params } = buildListSql(requestCols, profileCols, cityCols, opts);
  const res = await db.query(sql, params);
  return (res.rows || []) as AdminCustomerRequest[];
}

async function listWithFallbackQueries(opts: ListOpts): Promise<AdminCustomerRequest[]> {
  const limit = Math.min(Math.max(Number(opts.limit || 200), 1), 500);
  const ref = String(opts.ref || "").trim();
  const pending = opts.pendingOnly
    ? `WHERE lower(COALESCE(cr.status::text, 'pending')) IN ('pending','new','open')`
    : "";
  const attempts = [
    `SELECT cr.id::text AS id,
            COALESCE(NULLIF(TRIM(p.name::text), ''), NULLIF(TRIM(cr.notes::text), ''), cr.id::text) AS name,
            p.phone::text AS phone,
            NULL::text AS email,
            cr.service_type::text AS service_type,
            c.name::text AS city,
            cr.status::text AS status,
            cr.id::text AS ref,
            cr.notes::text AS notes,
            cr.created_at::text AS created_at
     FROM customer_requests cr
     LEFT JOIN profiles p ON p.id::text = cr.customer_id::text
     LEFT JOIN cities c ON c.id::text = cr.city_id::text
     ${pending}
     ORDER BY cr.created_at DESC NULLS LAST
     LIMIT ${limit}`,
    `SELECT cr.id::text AS id,
            COALESCE(NULLIF(TRIM(cr.notes::text), ''), cr.id::text) AS name,
            NULL::text AS phone,
            NULL::text AS email,
            cr.service_type::text AS service_type,
            NULL::text AS city,
            cr.status::text AS status,
            cr.id::text AS ref,
            cr.notes::text AS notes,
            cr.created_at::text AS created_at
     FROM customer_requests cr
     ${pending}
     ORDER BY cr.created_at DESC NULLS LAST
     LIMIT ${limit}`,
    `SELECT cr.id::text AS id,
            cr.id::text AS name,
            NULL::text AS phone,
            NULL::text AS email,
            cr.service_type::text AS service_type,
            NULL::text AS city,
            cr.status::text AS status,
            cr.id::text AS ref,
            NULL::text AS notes,
            cr.created_at::text AS created_at
     FROM customer_requests cr
     ORDER BY cr.created_at DESC NULLS LAST
     LIMIT ${limit}`,
  ];

  let lastError = "customer_requests query failed";
  for (const sql of attempts) {
    try {
      const res = await db.query(sql);
      let rows = (res.rows || []) as AdminCustomerRequest[];
      if (ref) rows = rows.filter((row) => row.id === ref || row.ref === ref);
      if (opts.pendingOnly) {
        rows = rows.filter((row) =>
          ["pending", "new", "open"].includes(String(row.status || "pending").toLowerCase())
        );
      }
      return rows;
    } catch (e) {
      lastError = e instanceof Error ? e.message : String(e);
    }
  }
  throw new Error(lastError);
}

export async function listAdminCustomerRequests(opts: ListOpts = {}): Promise<AdminCustomerRequest[]> {
  try {
    return await listWithKnownColumns(opts);
  } catch {
    return listWithFallbackQueries(opts);
  }
}

export async function latestAdminCustomerRequest(): Promise<AdminCustomerRequest | null> {
  const rows = await listAdminCustomerRequests({ limit: 1 });
  return rows[0] || null;
}
