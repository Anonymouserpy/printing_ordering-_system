import { requireStaff } from "@/lib/session";
import { getStaffAcceptedOrdersPoll } from "@/lib/poll-data";
import { AcceptedOrdersList } from "@/components/staff/AcceptedOrdersList";

export const instant = false;

export default async function AcceptedOrdersPage() {
  const { session } = await requireStaff();
  const orders = await getStaffAcceptedOrdersPoll(session.userId);

  return (
    <div>
      <div className="mb-4">
        <h1 className="text-2xl font-bold">Accepted Orders</h1>
        <p className="text-sm text-zinc-600">
          Upload mockups and test prints for customer review. For mass printing
          and heat pressing, enter the quantity and notify the customer.
        </p>
      </div>
      <AcceptedOrdersList initialOrders={orders} currentUserId={session.userId} />
    </div>
  );
}
