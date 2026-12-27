"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { saveCustomerHomeContent } from "@/lib/customer-home";
import type { CustomerHomeContent } from "@/lib/customer-home";

export async function saveCustomerHome(formData: FormData) {
  await requireAdmin();

  const hero = {
    eyebrow: String(formData.get("eyebrow") ?? "").trim(),
    titleLine1: String(formData.get("titleLine1") ?? "").trim(),
    titleLine2: String(formData.get("titleLine2") ?? "").trim(),
    subtitle: String(formData.get("subtitle") ?? "").trim(),
    meta: String(formData.get("meta") ?? "")
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean),
  };

  const showcaseJson = String(formData.get("showcaseJson") ?? "[]");
  let categories;
  try {
    categories = JSON.parse(showcaseJson);
  } catch {
    throw new Error("Showcase JSON is not valid.");
  }

  const content: CustomerHomeContent = { hero, categories };
  await saveCustomerHomeContent(content);
  revalidatePath("/customer");
}