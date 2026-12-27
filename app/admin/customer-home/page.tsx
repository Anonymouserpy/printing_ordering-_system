import { requireAdmin } from "@/lib/auth";
import { getCustomerHomeContent } from "@/lib/customer-home";
import { CustomerHomeEditor } from "@/components/admin/CustomerHomeEditor";

export const instant = false;

export default async function AdminCustomerHomePage() {
  await requireAdmin();
  const content = await getCustomerHomeContent();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Customer Home Page</h1>
        <p className="text-sm text-zinc-600">
          Edit the hero text and showcase collections shown to customers.
        </p>
      </div>

      <CustomerHomeEditor initial={content} />
    </div>
  );
}