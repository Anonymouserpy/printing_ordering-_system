import { prisma } from "@/app/lib/db";
import {
  badRequest,
  getSessionUser,
  unauthorized,
} from "@/app/lib/session";

const userSelect = { userId: true, name: true, email: true, role: true } as const;

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  const url = new URL(request.url);
  const withUserId = Number(url.searchParams.get("withUser"));
  const all = url.searchParams.get("all") === "1";

  const contacts = await prisma.user.findMany({
    where: {
      isActive: true,
      userId: { not: user.id },
      ...(user.role === "CUSTOMER" ? { role: "MANAGER" } : {}),
      ...(user.role === "STAFF" ? { role: "MANAGER" } : {}),
      ...(user.role === "MANAGER" ? { role: { in: ["CUSTOMER", "MANAGER", "ADMIN"] } } : {}),
    },
    select: userSelect,
    orderBy: [{ role: "asc" }, { name: "asc" }],
  });

  if (all && user.role === "ADMIN") {
    const messages = await prisma.message.findMany({
      include: { sender: { select: userSelect }, receiver: { select: userSelect } },
      orderBy: { createdAt: "asc" },
    });
    return Response.json(
      JSON.parse(JSON.stringify({ contacts: [], messages }))
    );
  }

  const messages = await prisma.message.findMany({
    where: Number.isFinite(withUserId) && withUserId > 0
      ? {
          OR: [
            { senderId: user.id, receiverId: withUserId },
            { senderId: withUserId, receiverId: user.id },
          ],
        }
      : { OR: [{ senderId: user.id }, { receiverId: user.id }] },
    include: { sender: { select: userSelect }, receiver: { select: userSelect } },
    orderBy: { createdAt: "asc" },
  });

  return Response.json(
    JSON.parse(JSON.stringify({ contacts, messages }))
  );
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  try {
    const body = await request.json();
    const receiverId = Number(body.receiverId);
    const text = String(body.body ?? "").trim();
    if (!Number.isFinite(receiverId)) return badRequest("A recipient is required.");
    if (!text) return badRequest("Message cannot be empty.");

    const receiver = await prisma.user.findUnique({ where: { userId: receiverId } });
    if (!receiver || !receiver.isActive) return badRequest("Recipient was not found.");

    const orderId =
      body.orderId !== undefined && body.orderId !== null && body.orderId !== ""
        ? Number(body.orderId)
        : null;

    const message = await prisma.message.create({
      data: {
        senderId: user.id,
        receiverId,
        body: text,
        orderId: orderId && Number.isFinite(orderId) ? orderId : null,
        attachmentUrl: body.attachmentUrl ? String(body.attachmentUrl) : null,
      },
      include: { sender: { select: userSelect }, receiver: { select: userSelect } },
    });

    return Response.json({ message: JSON.parse(JSON.stringify(message)) }, { status: 201 });
  } catch (error) {
    return badRequest(error instanceof Error ? error.message : "Could not send message.");
  }
}
