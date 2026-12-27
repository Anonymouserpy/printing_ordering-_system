import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getCustomerNotificationsPoll } from "@/lib/poll-data";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { error: "Not authorized." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }
  if (session.role !== "CUSTOMER") {
    return NextResponse.json(
      { error: "Not authorized." },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const notifications = await getCustomerNotificationsPoll(session.userId);
    return NextResponse.json(notifications, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json(
      { error: "Could not load updates." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
