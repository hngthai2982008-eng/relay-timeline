import { betterAuth } from "better-auth";
import { Pool } from "pg";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

function connect() {
  if (
    !process.env.DATABASE_URL ||
    !process.env.BETTER_AUTH_SECRET ||
    !process.env.BETTER_AUTH_URL
  ) {
    throw new Error("Missing Relay configuration. Run npm run setup.");
  }
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 6,
    connectionTimeoutMillis: 5000,
  });
  const auth = betterAuth({
    baseURL: process.env.BETTER_AUTH_URL,
    secret: process.env.BETTER_AUTH_SECRET,
    database: pool,
    emailAndPassword: { enabled: true, disableSignUp: true },
    telemetry: { enabled: false },
  });
  return { pool, auth };
}

const local = globalThis as typeof globalThis & {
  relay?: ReturnType<typeof connect>;
};
export function services() {
  return (local.relay ??= connect());
}

export async function session() {
  return services().auth.api.getSession({ headers: await headers() });
}

export async function requireUser() {
  const current = await session();
  if (!current) redirect("/sign-in");
  return current.user;
}
