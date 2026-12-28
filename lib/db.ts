import { Pool, type QueryResult, type QueryResultRow } from "pg";

const databaseUrl = process.env.DATABASE_URL;

let pool: Pool;

function isSessionLimit(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return message.includes("EMAXCONNSESSION") || message.includes("max clients reached");
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

try {
  if (!databaseUrl) {
    console.error("DATABASE_URL is missing");
  } else {
    pool = new Pool({
      connectionString: databaseUrl,
      ssl: { rejectUnauthorized: false },
      // Supabase session mode allows 15 clients. Each serverless instance must stay small.
      max: 1,
      idleTimeoutMillis: 4000,
      connectionTimeoutMillis: 8000,
      allowExitOnIdle: true,
    });

    const rawQuery = pool.query.bind(pool);
    pool.query = (async (...args: unknown[]) => {
      let lastError: unknown;
      for (let attempt = 0; attempt < 4; attempt++) {
        try {
          return await (rawQuery as (...queryArgs: unknown[]) => Promise<QueryResult<QueryResultRow>>)(...args);
        } catch (error) {
          lastError = error;
          if (!isSessionLimit(error) || attempt === 3) throw error;
          await sleep(350 * (attempt + 1));
        }
      }
      throw lastError;
    }) as typeof pool.query;
  }
} catch (e) {
  console.error("Failed to initialize database pool:", e);
}

export const db = (pool! || {
  query: async (...args: any[]) => { throw new Error(`Database not configured (URL: ${databaseUrl ? 'Present' : 'Missing'})`); },
  connect: async () => { throw new Error("Database not configured"); },
  on: () => {},
  end: async () => {},
}) as unknown as Pool;
