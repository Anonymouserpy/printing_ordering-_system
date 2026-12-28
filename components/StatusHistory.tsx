import { formatDate, statusLabel } from "@/lib/workflow";
import type { HistoryRecord } from "@/lib/types";

function cleanRemarks(remarks: string | null): string {
  let text = (remarks ?? "").trim();
  // Hide machine-readable JSON payloads from the history view.
  text = text.replace(/\s*\|\s*(NAMING_SIZING_JSON|SEWER_ASSIGNMENT_JSON):[\s\S]*$/, "");
  text = text.replace(/\s*(NAMING_SIZING_JSON|SEWER_ASSIGNMENT_JSON):[\s\S]*$/, "");
  const uploadedMatch = text.match(/^Uploaded ([A-Z_]+): \S+(?: *\| *([\s\S]*))?$/);
  if (uploadedMatch) {
    const note = uploadedMatch[2]?.trim();
    return note ? `Uploaded ${uploadedMatch[1]}: ${note}` : `Uploaded ${uploadedMatch[1]}`;
  }
  const designMatch = text.match(/^Customer provided design: \S+(?: *\| *([\s\S]*))?$/);
  if (designMatch) {
    const note = designMatch[1]?.trim();
    return note
      ? `Customer provided design: ${note}`
      : "Customer provided design";
  }
  return text;
}

function eventTimeLabel(remarks: string | null): string | null {
  const text = (remarks ?? "").trim();
  if (text.startsWith("Started ")) return "Started at";
  if (
    text.startsWith("Completed ") ||
    text.startsWith("Mass printing quantity:") ||
    text.startsWith("Heat pressing quantity:") ||
    text.startsWith("Cutting quantity:") ||
    text.startsWith("Packed by") ||
    text.startsWith("Delivered by") ||
    text.startsWith("Picked up by")
  ) {
    return "Done at";
  }
  return null;
}

export function StatusHistory({
  history,
  compact = false,
  variant = "default",
}: {
  history: HistoryRecord[];
  compact?: boolean;
  variant?: "default" | "customer";
}) {
  const isCustomer = variant === "customer";

  if (history.length === 0) {
    return (
      <p
        className={isCustomer ? "text-sm" : "text-sm text-zinc-500"}
        style={isCustomer ? { color: "var(--tl-muted)" } : undefined}
      >
        No status history yet.
      </p>
    );
  }

  if (isCustomer) {
    return (
      <ol className="space-y-2">
        {history.map((row) => {
          const timeLabel = eventTimeLabel(row.remarks);
          return (
            <li
              key={row.history_id}
              style={{
                borderRadius: 10,
                border: "1px solid var(--tl-line)",
                background: "rgba(36, 38, 43, 0.55)",
                padding: "10px 12px",
                fontSize: 13,
              }}
            >
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 6,
                  marginBottom: 4,
                }}
              >
                <span
                  style={{
                    fontWeight: 600,
                    color: "var(--tl-primary-soft)",
                    fontSize: 13,
                  }}
                >
                  {statusLabel(row.status)}
                </span>
                <span
                  style={{
                    fontSize: 11,
                    color: "var(--tl-muted)",
                  }}
                >
                  {timeLabel ? `${timeLabel} ` : ""}
                  {formatDate(row.changed_at)}
                </span>
              </div>
              {!compact ? (
                <p style={{ fontSize: 11, color: "var(--tl-muted)", margin: 0 }}>
                  {row.changed_by_name ?? "System"}
                  {row.role_used ? ` (${row.role_used})` : ""}
                </p>
              ) : null}
              {row.remarks ? (
                <p
                  style={{
                    marginTop: 6,
                    fontSize: 12,
                    color: "var(--tl-text)",
                    wordBreak: "break-word",
                    whiteSpace: "pre-line",
                  }}
                >
                  {cleanRemarks(row.remarks)}
                </p>
              ) : null}
            </li>
          );
        })}
      </ol>
    );
  }

  return (
    <ol className="space-y-2">
      {history.map((row) => {
        const timeLabel = eventTimeLabel(row.remarks);
        return (
          <li
            key={row.history_id}
            className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-1">
              <span className="font-semibold">{statusLabel(row.status)}</span>
              <span className="text-xs text-zinc-500">
                {timeLabel ? `${timeLabel} ` : ""}
                {formatDate(row.changed_at)}
              </span>
            </div>
            {!compact ? (
              <p className="text-xs text-zinc-600">
                {row.changed_by_name ?? "System"}
                {row.role_used ? ` (${row.role_used})` : ""}
              </p>
            ) : null}
            {row.remarks ? (
              <p className="mt-1 break-words text-zinc-700">
                {cleanRemarks(row.remarks)}
              </p>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
