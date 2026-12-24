import { services } from "@/lib/auth";

export async function POST(request: Request) {
  const path = new URL(request.url).pathname;
  if (!["/api/auth/sign-in/email", "/api/auth/sign-out"].includes(path))
    return new Response(null, { status: 404 });
  return services().auth.handler(request);
}
