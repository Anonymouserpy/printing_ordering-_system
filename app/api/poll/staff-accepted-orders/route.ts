import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getStaffAcceptedOrdersPoll } from "@/lib/poll-data";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { error: "Not authorized." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }
  if (session.role !== "STAFF" && session.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Not authorized." },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const orders = await getStaffAcceptedOrdersPoll(session.userId);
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
