"use client";

import { Button } from "@/components/ui/button";

/** Exports currently loaded query rows as CSV — no fabricated series. */
export function ExportButton({
  filename,
  rows,
}: {
  filename: string;
  rows: Array<Record<string, string | number>>;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => {
        if (rows.length === 0) return;
        const headers = Object.keys(rows[0]!);
        const lines = [
          headers.join(","),
          ...rows.map((r) =>
            headers
              .map((h) => {
                const v = String(r[h] ?? "");
                return `"${v.replaceAll('"', '""')}"`;
              })
              .join(","),
          ),
        ];
        const blob = new Blob([lines.join("\n")], { type: "text/csv" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
      }}
    >
      Export CSV
    </Button>
  );
}
