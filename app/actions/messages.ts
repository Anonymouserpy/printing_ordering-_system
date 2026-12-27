"use server";

import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { getSession, getStaffRoles } from "@/lib/auth";
import { getOrderMessageAccess } from "@/lib/order-access";
import { getChatManagers } from "@/lib/poll-data";
import type { ActionResult } from "@/lib/types";

function revalidateMessaging() {
  revalidatePath("/customer/orders");
  revalidatePath("/customer");
  revalidatePath("/staff/ordered-items");
  revalidatePath("/staff/accepted-orders");
}

/** Send a chat message from the logged-in customer or staff user. */
export async function markOrderMessagesRead(
  orderId: number
): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { error: "Not authorized." };

  const validOrderId =
    orderId && Number.isFinite(orderId) && orderId > 0
      ? Math.floor(orderId)
      : null;
  if (!validOrderId) return { error: "Invalid order." };

  const roles =
    session.role === "STAFF" || session.role === "ADMIN"
      ? await getStaffRoles(session.userId, session.role)
      : [];
  const access = await getOrderMessageAccess(
    validOrderId,
    session.userId,
    session.role,
    roles
  );
  if (!access) return { error: "Not authorized." };

  await sql`
    UPDATE messages
    SET is_read = TRUE
    WHERE order_id = ${validOrderId}
      AND receiver_id = ${session.userId}
      AND is_read = FALSE
  `;

  revalidateMessaging();
  return { success: true };
}

export async function sendMessage(
  receiverId: number,
  body: string,
  orderId?: number | null
): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { error: "Not authorized." };

  const text = body.trim();
  if (!text) return { error: "Write a message first." };
  if (text.length > 2000) {
    return { error: "Message is too long." };
  }

  const validOrderId =
    orderId && Number.isFinite(orderId) && orderId > 0
      ? Math.floor(orderId)
      : null;

  // Order-based unified conversation.
  if (validOrderId) {
    const roles =
      session.role === "STAFF" || session.role === "ADMIN"
        ? await getStaffRoles(session.userId, session.role)
        : [];
    const access = await getOrderMessageAccess(
      validOrderId,
      session.userId,
      session.role,
      roles
    );
    if (!access) return { error: "Not authorized." };

    // Receiver is determined server-side so users cannot target arbitrary
    // accounts through an order conversation.
    let recipient: number;
    if (session.role === "CUSTOMER") {
      if (access.acceptedById) {
        recipient = access.acceptedById;
      } else {
        const managers = await getChatManagers();
        recipient = managers[0]?.user_id ?? 0;
      }
      if (!recipient) {
        return { error: "No staff member is available right now." };
      }
    } else {
      if (!access.customerUserId) {
        return { error: "Customer account not found." };
      }
      recipient = access.customerUserId;
    }

    if (recipient === session.userId) {
      return { error: "You cannot send a message to yourself." };
    }

    await sql`
      INSERT INTO messages
        (order_id, sender_id, receiver_id, body, is_read)
      VALUES
        (${validOrderId}, ${session.userId}, ${recipient}, ${text}, FALSE)
    `;

    revalidateMessaging();
    return { success: true };
  }

  // Legacy manager-to-customer conversation (no order).
  const recipient = Math.floor(Number(receiverId));
  if (!Number.isFinite(recipient) || recipient <= 0) {
    return { error: "Choose who to send the message to." };
  }
  if (recipient === session.userId) {
    return { error: "You cannot send a message to yourself." };
  }

  await sql`
    INSERT INTO messages
      (order_id, sender_id, receiver_id, body, is_read)
    VALUES
      (NULL, ${session.userId}, ${recipient}, ${text}, FALSE)
  `;

  revalidateMessaging();
  return { success: true };
}
