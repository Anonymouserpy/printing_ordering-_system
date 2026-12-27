import type { HistoryRecord, OrderStatus, ProductionRole } from "@/lib/types";

export const ORDER_STATUSES: OrderStatus[] = [
  "APPROVED",
  "MOCK_UP",
  "TEST_PRINTING",
  "NAMING_SIZING",
  "MASS_PRINTING",
  "HEAT_PRESSING",
  "CUTTING",
  "SEWING",
  "PACKAGING",
  "DELIVERY",
  "FINISHED",
  "CANCELLED",
];

/** The next status after each status. FINISHED has no next status. */
export const NEXT_STATUS: Record<OrderStatus, OrderStatus | null> = {
  APPROVED: "MOCK_UP",
  MOCK_UP: "TEST_PRINTING",
  TEST_PRINTING: "NAMING_SIZING",
  NAMING_SIZING: "MASS_PRINTING",
  MASS_PRINTING: "HEAT_PRESSING",
  HEAT_PRESSING: "CUTTING",
  CUTTING: "SEWING",
  SEWING: "PACKAGING",
  PACKAGING: "DELIVERY",
  DELIVERY: "FINISHED",
  FINISHED: null,
  CANCELLED: null,
};

/** The production role that must accept the order at each status. */
export const REQUIRED_ROLE: Record<OrderStatus, ProductionRole | null> = {
  APPROVED: "MANAGER",
  MOCK_UP: "DESIGNER",
  TEST_PRINTING: "PRINTING OPERATOR",
  NAMING_SIZING: "DESIGNER",
  MASS_PRINTING: "PRINTING OPERATOR",
  HEAT_PRESSING: "HEAT_PRESS OPERATOR",
  CUTTING: "CUTTER",
  SEWING: "SEWING",
  PACKAGING: null,
  DELIVERY: null,
  FINISHED: null,
  CANCELLED: null,
};

export const PRODUCTION_ROLES: ProductionRole[] = [
  "MANAGER",
  "DESIGNER",
  "CUTTER",
  "PRINTING OPERATOR",
  "HEAT_PRESS OPERATOR",
  "SEWING",
];

export function statusLabel(status: OrderStatus): string {
  return status.replaceAll("_", " ");
}

/** Friendly customer-facing text for a staff update in the order history. */
export function describeStaffUpdate(
  remarks: string | null,
  status: OrderStatus
): string {
  const text = (remarks ?? "").trim();
  if (!text) return "";
  const label = statusLabel(status);
  const upload = parseUploadRemark(text);
  if (upload) {
    return status === "NAMING_SIZING"
      ? "Naming & sizing details are ready for your review."
      : `Staff uploaded a new ${label.toLowerCase()} image for your review.`;
  }
  if (text.startsWith("Accepted by")) {
    return `Staff accepted your order for ${label}.`;
  }
  if (text.startsWith("Started ")) {
    return `Your order is now under process (${label}).`;
  }
  if (text.startsWith("Assigned sewers")) {
    const data = parseSewerAssignment(text);
    if (data && data.sewers.length > 0) {
      return `Sewers assigned for sewing: ${formatSewerAssignmentSummary(data)}.`;
    }
    return "Sewers were assigned for sewing.";
  }
  if (text.startsWith("Rejected by")) {
    const index = text.indexOf(":");
    return index >= 0
      ? `Staff rejected your order: ${text.slice(index + 1).trim()}`
      : "Staff rejected your order.";
  }
  const completed = text.match(/^Completed ([A-Z_]+) by/);
  if (completed) {
    return `Staff completed ${statusLabel(
      completed[1] as OrderStatus
    )}. Your order moved to the next stage.`;
  }
  const mass = text.match(/Mass printing quantity: (\d+)/i);
  if (mass) {
    return `Staff completed mass printing (${mass[1]} pcs). Your order moved to the next stage.`;
  }
  const heat = text.match(/Heat pressing quantity: (\d+)/i);
  if (heat) {
    return `Staff completed heat pressing (${heat[1]} pcs). Your order moved to the next stage.`;
  }
  const cutting = text.match(/Cutting quantity: (\d+)/i);
  if (cutting) {
    return `Staff completed cutting (${cutting[1]} pcs). Your order moved to the next stage.`;
  }
  if (text.startsWith("Packed by")) {
    return "Staff packed your order. It is ready for delivery or pickup.";
  }
  if (text.startsWith("Delivered by")) {
    return "Your order was delivered.";
  }
  if (text.startsWith("Picked up by")) {
    return "Your order was picked up.";
  }
  if (text.startsWith("Remake mock up requested")) {
    return "Staff requested a new mock up.";
  }
  return text.split("|")[0].trim().slice(0, 200);
}

export function readyLabel(requiredRole: ProductionRole | null, status: OrderStatus): string {
  return `Ready for ${requiredRole ?? statusLabel(status)}`;
}

/**
 * Check whether a staff member can handle an order in the given status.
 * A manager can also handle SEWING, not only staff with the SEWING role.
 */
export function canHandleStage(
  roles: ProductionRole[],
  status: OrderStatus,
  requiredRole: ProductionRole | null
): boolean {
  if (requiredRole === null) return true;
  if (roles.includes(requiredRole)) return true;
  if (
    status === "SEWING" &&
    requiredRole === "SEWING" &&
    roles.includes("MANAGER")
  ) {
    return true;
  }
  return false;
}

/** Parse a remark like "Uploaded MOCK_UP: /uploads/a.png | note". */
export function parseUploadRemark(remarks: string | null): {
  status: string;
  url: string;
  note: string;
} | null {
  if (!remarks) return null;
  const match = remarks.match(/^Uploaded ([A-Z_]+): (\S+)(?: *\| *([\s\S]*))?$/);
  if (!match) return null;
  return { status: match[1], url: match[2], note: match[3] ?? "" };
}

/** Parse the comment from "Customer rejected <status>: <comment>". */
export function parseRejectionRemark(remarks: string | null): string | null {
  if (!remarks) return null;
  const match = remarks.match(/^Customer rejected [A-Z_]+: ([\s\S]*)$/);
  return match ? match[1] : null;
}

export type StageState = {
  latestUpload: { url: string; note: string; historyId: number } | null;
  pendingReview: boolean;
  rejected: boolean;
  rejectionComment: string | null;
  approved: boolean;
};

/**
 * Read the history rows of one stage (the current order status) in order.
 * The last action decides what the staff and the customer see.
 */
export function getStageState(
  history: HistoryRecord[],
  status: OrderStatus
): StageState {
  const state: StageState = {
    latestUpload: null,
    pendingReview: false,
    rejected: false,
    rejectionComment: null,
    approved: false,
  };

  const rows = history
    .filter((row) => row.status === status)
    .slice()
    .sort((a, b) => a.history_id - b.history_id);

  for (const row of rows) {
    const remarks = row.remarks ?? "";

    // A new acceptance or a remake starts a fresh review cycle. Drop any
    // decision carried over from an earlier submission so an old approval or
    // rejection can never decide the state of a newer one.
    if (
      remarks.startsWith("Accepted by") ||
      remarks.startsWith("Remake mock up requested")
    ) {
      state.latestUpload = null;
      state.pendingReview = false;
      state.rejected = false;
      state.rejectionComment = null;
      state.approved = false;
      continue;
    }

    const upload = parseUploadRemark(remarks);

    if (upload) {
      state.latestUpload = {
        url: upload.url,
        note: upload.note,
        historyId: row.history_id,
      };
      state.pendingReview = true;
      state.rejected = false;
      state.rejectionComment = null;
      state.approved = false;
    } else if (remarks.startsWith("Customer rejected")) {
      state.pendingReview = false;
      state.rejected = true;
      state.rejectionComment = parseRejectionRemark(remarks) ?? "";
      state.approved = false;
    } else if (remarks.startsWith("Customer approved")) {
      // Approval only applies to the latest submission. If there is no
      // upload for the current cycle, ignore the stale approval.
      if (state.latestUpload !== null) {
        state.pendingReview = false;
        state.rejected = false;
        state.rejectionComment = null;
        state.approved = true;
      }
    }
  }

  return state;
}

/** Latest mass printing quantity written in the order history, if any. */
export function findMassPrintingQuantity(
  history: HistoryRecord[]
): number | null {
  let quantity: number | null = null;
  for (const row of history) {
    const remarks = row.remarks ?? "";
    const match =
      remarks.match(/Mass printing quantity: (\d+)/i) ??
      remarks.match(/\(quantity: (\d+)\)/i);
    if (match) quantity = Number(match[1]);
  }
  return quantity;
}

/** Latest heat pressing quantity written in the order history, if any. */
export function findHeatPressingQuantity(
  history: HistoryRecord[]
): number | null {
  let quantity: number | null = null;
  for (const row of history) {
    const remarks = row.remarks ?? "";
    const match = remarks.match(/Heat pressing quantity: (\d+)/i);
    if (match) quantity = Number(match[1]);
  }
  return quantity;
}

/** Latest cutting quantity written in the order history, if any. */
export function findCuttingQuantity(
  history: HistoryRecord[]
): number | null {
  let quantity: number | null = null;
  for (const row of history) {
    const remarks = row.remarks ?? "";
    const match = remarks.match(/Cutting quantity: (\d+)/i);
    if (match) quantity = Number(match[1]);
  }
  return quantity;
}

/** Statuses that use quantity instead of an image and skip customer approval. */
export const QUANTITY_STATUSES: OrderStatus[] = [
  "MASS_PRINTING",
  "HEAT_PRESSING",
  "CUTTING",
];

export type SewerAssignmentEntry = {
  name: string;
  quantity: number;
};

export type SewerAssignment = {
  sewers: SewerAssignmentEntry[];
  total: number;
};

const SEWER_JSON_MARKER = "SEWER_ASSIGNMENT_JSON:";

/** Turn unknown JSON data into a clean SewerAssignment object. */
export function normalizeSewerAssignment(input: unknown): SewerAssignment {
  const raw = Array.isArray(input)
    ? input
    : input && typeof input === "object"
      ? ((input as { sewers?: unknown }).sewers ?? [])
      : [];
  const list = Array.isArray(raw) ? raw : [];
  const sewers: SewerAssignmentEntry[] = [];
  for (const entry of list) {
    if (!entry || typeof entry !== "object") continue;
    const row = entry as Record<string, unknown>;
    const name = String(row.name ?? "").trim();
    const qty = Math.floor(Number(row.quantity ?? row.qty ?? 0));
    sewers.push({
      name,
      quantity: Number.isFinite(qty) && qty > 0 ? qty : 0,
    });
  }
  const total = sewers.reduce((sum, entry) => sum + entry.quantity, 0);
  return { sewers, total };
}

/** Parse the SewerAssignment JSON marker inside a remark or note. */
export function parseSewerAssignment(
  text: string | null
): SewerAssignment | null {
  if (!text) return null;
  const index = text.indexOf(SEWER_JSON_MARKER);
  if (index < 0) return null;
  const raw = text.slice(index + SEWER_JSON_MARKER.length).trim();
  try {
    return normalizeSewerAssignment(JSON.parse(raw));
  } catch {
    return null;
  }
}

/** Latest saved SewerAssignment in the SEWING history, if any. */
export function findSewerAssignment(
  history: HistoryRecord[]
): SewerAssignment | null {
  let data: SewerAssignment | null = null;
  const rows = history
    .filter((row) => row.status === "SEWING")
    .slice()
    .sort((a, b) => a.history_id - b.history_id);
  for (const row of rows) {
    const parsed = parseSewerAssignment(row.remarks);
    if (parsed) data = parsed;
  }
  return data;
}

/** Human-readable summary of the sewer assignment. */
export function formatSewerAssignmentSummary(data: SewerAssignment): string {
  return data.sewers
    .filter((entry) => entry.name || entry.quantity > 0)
    .map((entry) => `${entry.name}: ${entry.quantity} pcs`)
    .join(", ");
}

/** Validate the sewer assignment. Returns an error or null. */
export function validateSewerAssignment(
  data: SewerAssignment,
  orderedQty: number
): string | null {
  if (data.sewers.length === 0) {
    return "Add at least one sewer.";
  }
  for (let index = 0; index < data.sewers.length; index++) {
    const entry = data.sewers[index];
    if (!entry.name) {
      return `Sewer #${index + 1} needs a name.`;
    }
    if (entry.quantity <= 0) {
      return `Sewer ${entry.name} must have at least 1 item to sew.`;
    }
  }
  if (orderedQty > 0 && data.total !== orderedQty) {
    return `Total assigned must equal the ordered quantity (${data.total} / ${orderedQty}).`;
  }
  return null;
}

export type NamingSizingDetails = {
  size: string;
  color: string;
  name: string;
  jerseyNumber: string;
};

/** Parse the naming & sizing note: "Size: M; Color: Red; Name: Juan; Jersey number: 7". */
export function parseNamingSizingNote(
  note: string | null
): NamingSizingDetails | null {
  if (!note) return null;
  const data: NamingSizingDetails = {
    size: "",
    color: "",
    name: "",
    jerseyNumber: "",
  };
  for (const part of note.split(";")) {
    const index = part.indexOf(":");
    if (index < 0) continue;
    const key = part.slice(0, index).trim().toLowerCase();
    const value = part.slice(index + 1).trim();
    if (key === "size") data.size = value;
    else if (key === "color") data.color = value;
    else if (key === "name") data.name = value;
    else if (key === "jersey number") data.jerseyNumber = value;
  }
  if (!data.size && !data.color && !data.name) return null;
  return data;
}

export const SIZE_OPTIONS = ["XS", "S", "M", "L", "XL", "2XL", "3XL"] as const;

export type NamingPiece = {
  size: string;
  name: string;
  number: string;
};

export type NamingSizingData = {
  sizes: Record<string, number>;
  pieces: NamingPiece[];
  notes: string;
};

const NAMING_JSON_MARKER = "NAMING_SIZING_JSON:";

/** Turn unknown JSON data into a clean NamingSizingData object. */
export function normalizeNamingSizingData(input: unknown): NamingSizingData {
  const obj =
    input && typeof input === "object"
      ? (input as Record<string, unknown>)
      : {};

  const sizes: Record<string, number> = {};
  if (obj.sizes && typeof obj.sizes === "object") {
    for (const [key, value] of Object.entries(
      obj.sizes as Record<string, unknown>
    )) {
      const count = Math.floor(Number(value));
      if (Number.isFinite(count) && count > 0) {
        sizes[String(key).toUpperCase()] = count;
      }
    }
  }

  const pieces: NamingPiece[] = [];
  const rawPieces = Array.isArray(obj.pieces)
    ? obj.pieces
    : Array.isArray(obj.roster)
      ? obj.roster
      : [];
  for (const entry of rawPieces) {
    if (!entry || typeof entry !== "object") continue;
    const row = entry as Record<string, unknown>;
    pieces.push({
      size: String(row.size ?? "").toUpperCase(),
      name: String(row.name ?? "").trim(),
      number: String(row.number ?? "").trim(),
    });
  }

  const notes = typeof obj.notes === "string" ? obj.notes.trim() : "";
  return { sizes, pieces, notes };
}

/** Parse the NamingSizingData JSON marker inside a remark or note. */
export function parseNamingSizingData(
  text: string | null
): NamingSizingData | null {
  if (!text) return null;
  const index = text.indexOf(NAMING_JSON_MARKER);
  if (index < 0) return null;
  const raw = text.slice(index + NAMING_JSON_MARKER.length).trim();
  try {
    return normalizeNamingSizingData(JSON.parse(raw));
  } catch {
    return null;
  }
}

/** Latest saved NamingSizingData in the NAMING_SIZING history, if any. */
export function findNamingSizingData(
  history: HistoryRecord[]
): NamingSizingData | null {
  let data: NamingSizingData | null = null;
  const rows = history
    .filter((row) => row.status === "NAMING_SIZING")
    .slice()
    .sort((a, b) => a.history_id - b.history_id);
  for (const row of rows) {
    const parsed = parseNamingSizingData(row.remarks);
    if (parsed) data = parsed;
  }
  return data;
}

/** Read the ordered quantity and whether the order contains a jersey. */
export function findJerseyInfo(notes: string | null): {
  orderedQty: number;
  isJersey: boolean;
} {
  const items = parseOrderItems(notes);
  const orderedQty = items.reduce((sum, item) => sum + item.quantity, 0);
  const isJersey =
    items.some(
      (item) =>
        /jersey/i.test(item.name) || /jersey/i.test(item.category)
    ) || (items.length === 0 && /jersey/i.test(notes ?? ""));
  return { orderedQty, isJersey };
}

export function totalAssignedSizes(data: NamingSizingData): number {
  return Object.values(data.sizes).reduce(
    (sum, count) => sum + (Number.isFinite(count) ? count : 0),
    0
  );
}

/** Validate the size breakdown and per-piece roster. Returns an error or null. */
export function validateNamingSizingData(
  data: NamingSizingData,
  orderedQty: number,
  isJersey: boolean
): string | null {
  const total = totalAssignedSizes(data);
  if (total !== orderedQty) {
    return `Total assigned sizes must equal the ordered quantity (${total} / ${orderedQty}).`;
  }
  if (isJersey) {
    if (data.pieces.length !== orderedQty) {
      return `Jersey roster must have ${orderedQty} pieces (${data.pieces.length} given).`;
    }
    for (let index = 0; index < data.pieces.length; index++) {
      const piece = data.pieces[index];
      if (!piece.size || !piece.name.trim() || !piece.number.trim()) {
        return `Piece #${index + 1} needs a size, name, and number.`;
      }
    }
  }
  return null;
}

/** Human-readable summary of the naming & sizing data. */
export function formatNamingSizingSummary(data: NamingSizingData): string {
  const sizeParts = Object.entries(data.sizes)
    .filter(([, count]) => count > 0)
    .map(([size, count]) => `${size}:${count}`);
  const parts: string[] = [
    `Naming & Sizing: ${sizeParts.length > 0 ? sizeParts.join(", ") : "none"}`,
  ];
  const namedPieces = data.pieces.filter(
    (piece) => piece.name.trim() || piece.number.trim()
  );
  if (namedPieces.length > 0) {
    parts.push(
      `Roster: ${namedPieces
        .map(
          (piece) =>
            `${piece.name}${piece.number ? ` #${piece.number}` : ""} (${piece.size})`
        )
        .join(", ")}`
    );
  }
  if (data.notes.trim()) {
    parts.push(`Notes: ${data.notes.trim()}`);
  }
  return parts.join(" | ");
}

export type OrderItemLine = {
  quantity: number;
  name: string;
  category: string;
  fabric: string | null;
  amount: number;
};

/** Parse the item lines written into orders.notes by createOrder. */
export function parseOrderItems(notes: string | null): OrderItemLine[] {
  if (!notes) return [];
  const items: OrderItemLine[] = [];
  for (const line of notes.split("\n")) {
    const match = line.match(
      /^\s*(\d+)x\s+(.+?)\s+\(([^)]*)\)\s+-\s+PHP\s+([\d.,]+)(?:\s*·\s*Fabric:\s*(.+))?\s*$/
    );
    if (!match) continue;
    items.push({
      quantity: Number(match[1]),
      name: match[2].trim(),
      category: match[3].trim(),
      fabric: match[5]?.trim() || null,
      amount: Number(match[4].replace(/,/g, "")),
    });
  }
  return items;
}

/** Read the extra notes text after the item lines, if any. */
export function parseOrderNotes(notes: string | null): string {
  if (!notes) return "";
  const match = notes.match(/(?:^|\n)Notes: ([\s\S]*)$/);
  return match ? match[1].trim() : "";
}

export function formatMoney(value: string | number): string {
  const number = typeof value === "string" ? Number(value) : value;
  if (Number.isNaN(number)) return "0.00";
  return number.toFixed(2);
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString();
}
