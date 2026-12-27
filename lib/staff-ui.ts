import { formatDate } from "@/lib/workflow";
import type { HistoryRecord } from "@/lib/types";

/** Turn "MOCK_UP" into "Mock Up". */
export function prettyStatus(status: string): string {
  return status
    .split("_")
    .map((part) => part.charAt(0) + part.slice(1).toLowerCase())
    .join(" ");
}

/** Format an amount as Philippine peso, e.g. "₱3,200.00". */
export function formatPeso(value: string | number): string {
  const number = typeof value === "string" ? Number(value) : value;
  const safe = Number.isFinite(number) ? number : 0;
  return `₱${safe.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/** Read the item lines written into orders.notes and build "Cap ×10". */
export function parseItemSummary(notes: string | null): string {
  if (!notes) return "";
  const items: string[] = [];
  for (const line of notes.split("\n")) {
    const match = line.match(/^\s*(\d+)x\s+(.+?)\s+\([^)]*\)\s+-\s+PHP/i);
    if (match) items.push(`${match[2].trim()} ×${Number(match[1])}`);
  }
  return items.join(", ");
}

/** Find the first uploaded image URL in a remark. */
export function extractUploadUrl(remarks: string | null): string | null {
  if (!remarks) return null;
  const httpMatch = remarks.match(/https?:\/\/[^\s|]+/);
  if (httpMatch) {
    return httpMatch[0].replace(/[|\s]+$/, "");
  }
  const match = remarks.match(/\/uploads\/[^\s|]+/);
  return match ? match[0] : null;
}

/**
 * The mock up image the customer approved, if any. This is the permanent
 * design of the order. Later uploads, such as a test print, do not change it.
 */
export function findApprovedMockUpUrl(history: HistoryRecord[]): string | null {
  let pendingUpload: string | null = null;
  let approved: string | null = null;
  const rows = history
    .slice()
    .sort((a, b) => a.history_id - b.history_id);
  for (const row of rows) {
    const remarks = row.remarks ?? "";
    if (row.status === "MOCK_UP" && remarks.startsWith("Uploaded MOCK_UP:")) {
      pendingUpload = extractUploadUrl(remarks) ?? pendingUpload;
    }
    if (remarks.startsWith("Customer approved MOCK_UP")) {
      approved = extractUploadUrl(remarks) ?? pendingUpload ?? approved;
      pendingUpload = null;
    }
  }
  return approved;
}

/**
 * Customer design for the order: the approved mock up if it exists,
 * otherwise the design image attached by the customer when ordering.
 */
export function findCustomerDesignUrl(history: HistoryRecord[]): string | null {
  const approvedMockUp = findApprovedMockUpUrl(history);
  if (approvedMockUp) return approvedMockUp;
  let url: string | null = null;
  for (const row of history) {
    if (/customer provided design/i.test(row.remarks ?? "")) {
      url = extractUploadUrl(row.remarks);
    }
  }
  return url;
}

/** Latest uploaded image in the order history, if any. */
export function findLatestUploadUrl(history: HistoryRecord[]): string | null {
  let url: string | null = null;
  for (const row of history) {
    const found = extractUploadUrl(row.remarks);
    if (found) url = found;
  }
  return url;
}

export function orderDateTime(order: {
  order_date?: string | Date | null;
  created_at?: string | Date | null;
}): string {
  return formatDate(order.order_date ?? order.created_at);
}
