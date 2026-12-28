import { NextResponse } from "next/server";
import { getSession, getStaffRoles } from "@/lib/auth";
import { getAdminOrderedItemsPoll } from "@/lib/poll-data";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { error: "Not authorized." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  let allowed = session.role === "ADMIN";
  if (!allowed && session.role === "STAFF") {
    const roles = await getStaffRoles(session.userId, session.role);
    allowed = roles.includes("MANAGER");
  }
  if (!allowed) {
    return NextResponse.json(
      { error: "Not authorized." },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const orders = await getAdminOrderedItemsPoll();
    return NextResponse.json(orders, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json(
      { error: "Could not load orders." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}