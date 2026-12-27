import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { getStaffRoles } from "@/lib/auth";
import {
  getChatManagers,
  getMessagesPoll,
  getOrderMessagesPoll,
} from "@/lib/poll-data";
import { getOrderMessageAccess } from "@/lib/order-access";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { error: "Not authorized." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }
  if (
    session.role !== "CUSTOMER" &&
    session.role !== "STAFF" &&
    session.role !== "ADMIN"
  ) {
    return NextResponse.json(
      { error: "Not authorized." },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }

  const searchParams = request.nextUrl.searchParams;
  const rawOrderId = searchParams.get("orderId");
  const orderId = rawOrderId ? Number(rawOrderId) : null;
  const safeOrderId =
    orderId && Number.isFinite(orderId) && orderId > 0 ? orderId : null;

  // Order-based unified conversation.
  if (safeOrderId) {
    const roles =
      session.role === "STAFF" || session.role === "ADMIN"
        ? await getStaffRoles(session.userId, session.role)
        : [];
    const access = await getOrderMessageAccess(
      safeOrderId,
      session.userId,
      session.role,
      roles
    );
    if (!access) {
      return NextResponse.json(
        { error: "Not authorized." },
        { status: 403, headers: { "Cache-Control": "no-store" } }
      );
    }
    try {
      const messages = await getOrderMessagesPoll(safeOrderId);
      return NextResponse.json(messages, {
        headers: { "Cache-Control": "no-store" },
      });
    } catch {
      return NextResponse.json(
        { error: "Could not load messages." },
        { status: 500, headers: { "Cache-Control": "no-store" } }
      );
    }
  }

  let otherUserId = Number(searchParams.get("managerId"));
  if (!Number.isFinite(otherUserId) || otherUserId <= 0) {
    otherUserId = 0;
    if (session.role === "CUSTOMER") {
      const managers = await getChatManagers();
      otherUserId = managers[0]?.user_id ?? 0;
    }
  }

  if (!otherUserId) {
    return NextResponse.json([], {
      headers: { "Cache-Control": "no-store" },
    });
  }

  try {
    const messages = await getMessagesPoll(session.userId, otherUserId);
    return NextResponse.json(messages, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json(
      { error: "Could not load messages." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
