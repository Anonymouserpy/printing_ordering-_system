"use server";

import { revalidatePath, updateTag } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { saveCustomerHomeContent } from "@/lib/customer-home";
import type { CustomerHomeContent } from "@/lib/customer-home";

export async function saveCustomerHome(content: CustomerHomeContent) {
  await requireAdmin();
  await saveCustomerHomeContent(content);
  updateTag("customer-home");
  revalidatePath("/customer");
}