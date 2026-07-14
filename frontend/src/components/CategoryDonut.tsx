import type { Summary } from "../types";

const PALETTE = [
  "#c9a227",
  "#c1543c",
  "#7fb8a3",
  "#8a7326",
  "#a6785a",
  "#5f8f7a",
  "#b98a3c",
  "#7a5c8a",
];

function formatMoney(n: number): string {
  return n.toLocaleString("en-IN", { maximumFractionDigits: 0 });
}

/**
 * A donut chart of expense-by-category, built from raw <path> arcs rather
 * than a charting library. For a dataset this small (a handful of
 * categories) hand-rolled SVG keeps the bundle lean and gives full control
 * over the ledger aesthetic (hairline strokes, tabular labels) that an
 * off-the-shelf chart component wouldn't match out of the box.
 */
export function CategoryDonut({ summary }: { summary: Summary | null }) {
  const expenseRows = (summary?.byCategory ?? []).filter((r) => r.type === "expense");
  const total = expenseRows.reduce((sum, r) => sum + r.total, 0);

  if (!summary || expenseRows.length === 0 || total === 0) {
    return (
      <div className="panel" style={{ marginBottom: 0 }}>
        <h3 className="panel-title">Spend by category</h3>
        <div className="empty-state">No expenses logged yet.</div>
      </div>
    );
  }

  const cx = 90;
  const cy = 90;
  const rOuter = 80;
  const rInner = 50;

  // polarToCartesian() already rotates 0deg to the top (12 o'clock), so the
  // first slice should start at 0, not -90 (that would double-rotate it).
  let angleStart = 0;
  const arcs = expenseRows.map((row, i) => {
    const fraction = row.total / total;
    const angleEnd = angleStart + fraction * 360;
    const path = describeDonutSlice(cx, cy, rInner, rOuter, angleStart, angleEnd);
    const arc = { path, color: PALETTE[i % PALETTE.length], row, fraction };
    angleStart = angleEnd;
    return arc;
  });

  return (
    <div className="panel" style={{ marginBottom: 0 }}>
      <h3 className="panel-title">Spend by category</h3>
      <div style={{ display: "flex", gap: 20, alignItems: "center", flexWrap: "wrap" }}>
        <svg width="180" height="180" viewBox="0 0 180 180" role="img" aria-label="Spend by category donut chart">
          {arcs.map((a, i) => (
            <path key={i} d={a.path} fill={a.color} stroke="var(--surface)" strokeWidth="1.5" />
          ))}
          <text
            x={cx}
            y={cy - 4}
            textAnchor="middle"
            fontFamily="IBM Plex Mono"
            fontSize="11"
            fill="var(--ink-faint)"
          >
            TOTAL
          </text>
          <text
            x={cx}
            y={cy + 14}
            textAnchor="middle"
            fontFamily="IBM Plex Mono"
            fontSize="14"
            fill="var(--ink)"
          >
            {formatMoney(total)}
          </text>
        </svg>
        <ul style={{ listStyle: "none", margin: 0, padding: 0, flex: 1, minWidth: 160 }}>
          {arcs.map((a, i) => (
            <li
              key={i}
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 10,
                fontSize: 12.5,
                padding: "4px 0",
                fontFamily: "var(--font-mono)",
              }}
            >
              <span style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--ink-muted)" }}>
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: 2,
                    background: a.color,
                    display: "inline-block",
                  }}
                />
                {a.row.category}
              </span>
              <span style={{ color: "var(--ink)" }}>{Math.round(a.fraction * 100)}%</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeDonutSlice(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startAngle: number,
  endAngle: number
): string {
  // Guard against a single 360-degree category producing a degenerate arc.
  const clampedEnd = endAngle - startAngle >= 359.9 ? startAngle + 359.9 : endAngle;
  const largeArc = clampedEnd - startAngle > 180 ? 1 : 0;

  const outerStart = polarToCartesian(cx, cy, rOuter, startAngle);
  const outerEnd = polarToCartesian(cx, cy, rOuter, clampedEnd);
  const innerStart = polarToCartesian(cx, cy, rInner, clampedEnd);
  const innerEnd = polarToCartesian(cx, cy, rInner, startAngle);

  return [
    `M ${outerStart.x} ${outerStart.y}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${outerEnd.x} ${outerEnd.y}`,
    `L ${innerStart.x} ${innerStart.y}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${innerEnd.x} ${innerEnd.y}`,
    "Z",
  ].join(" ");
}
