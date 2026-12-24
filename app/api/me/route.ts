import { getSessionUser, unauthorized } from "@/app/lib/session";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  return Response.json({ user });
}
