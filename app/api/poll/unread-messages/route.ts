import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { sql } from "@/lib/db";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { error: "Not authorized." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const rows = (await sql`
      SELECT order_id
      FROM messages
      WHERE receiver_id = ${session.userId}
        AND is_read = FALSE
        AND order_id IS NOT NULL
      GROUP BY order_id
    `) as unknown as { order_id: number }[];

    return NextResponse.json(
      rows.map((row) => row.order_id),
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { error: "Could not load unread messages." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
