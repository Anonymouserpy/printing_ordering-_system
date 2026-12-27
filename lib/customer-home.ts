import { sql } from "@/lib/db";
import { cacheTag } from "next/cache";
import { getShowcaseCategories } from "@/lib/showcase";
import type { ShowcaseCategory } from "@/lib/showcase";

export type CustomerHomeHero = {
  eyebrow: string;
  titleLine1: string;
  titleLine2: string;
  subtitle: string;
  meta: string[];
};

export type CustomerHomeContent = {
  hero: CustomerHomeHero;
  categories: ShowcaseCategory[];
};

const DEFAULT_HERO: CustomerHomeHero = {
  eyebrow: "YOUR CREATIVE SPACE",
  titleLine1: "Discover",
  titleLine2: "Creativity.",
  subtitle:
    "Explore finished clothing creations made by our PM GRAFICOS customers. Find inspiration for your next custom design.",
  meta: ["25 finished pieces", "5 collections", "Studio made"],
};

async function ensureTable() {
  await sql`
    CREATE TABLE IF NOT EXISTS site_settings (
      key text PRIMARY KEY,
      value jsonb NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `;
}

export async function getCustomerHomeContent(): Promise<CustomerHomeContent> {
  "use cache";
  cacheTag("customer-home");
  await ensureTable();
  const rows = (await sql`
    SELECT value
    FROM site_settings
    WHERE key = 'customer_home'
  `) as unknown as { value: CustomerHomeContent }[];
  if (rows[0]?.value) {
    return rows[0].value;
  }
  return {
    hero: DEFAULT_HERO,
    categories: getShowcaseCategories(),
  };
}

export async function saveCustomerHomeContent(
  content: CustomerHomeContent
): Promise<void> {
  await ensureTable();
  const payload = JSON.stringify(content);
  await sql`
    INSERT INTO site_settings (key, value, updated_at)
    VALUES ('customer_home', ${payload}::jsonb, now())
    ON CONFLICT (key)
    DO UPDATE SET value = ${payload}::jsonb, updated_at = now()
  `;
}