import type { Summary } from "../types";

function formatMonth(month: string): string {
  const [y, m] = month.split("-");
  const d = new Date(Number(y), Number(m) - 1, 1);
  return d.toLocaleDateString("en-US", { month: "short" });
}

export function TrendChart({ summary }: { summary: Summary | null }) {
  const rows = summary?.monthlyTrend ?? [];

  if (!summary || rows.length === 0) {
    return (
      <div className="panel" style={{ marginBottom: 0 }}>
        <h3 className="panel-title">6-month trend</h3>
        <div className="empty-state">Not enough history yet.</div>
      </div>
    );
  }

  const width = 320;
  const height = 180;
  const padding = { top: 10, right: 10, bottom: 24, left: 10 };
  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;

  const maxVal = Math.max(1, ...rows.map((r) => Math.max(r.income, r.expense)));
  const groupW = chartW / rows.length;
  const barW = Math.min(16, groupW / 3);

  return (
    <div className="panel" style={{ marginBottom: 0 }}>
      <h3 className="panel-title">
        6-month trend
        <span
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: 11,
            fontStyle: "normal",
            color: "var(--ink-faint)",
            marginLeft: "auto",
          }}
        >
          <span style={{ color: "var(--gold)" }}>■</span> income &nbsp;
          <span style={{ color: "var(--rose)" }}>■</span> expense
        </span>
      </h3>
      <svg width="100%" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Income vs expense by month">
        <line
          x1={padding.left}
          y1={height - padding.bottom}
          x2={width - padding.right}
          y2={height - padding.bottom}
          stroke="var(--line)"
        />
        {rows.map((row, i) => {
          const groupX = padding.left + i * groupW + groupW / 2;
          const incomeH = (row.income / maxVal) * chartH;
          const expenseH = (row.expense / maxVal) * chartH;
          const baseY = height - padding.bottom;

          return (
            <g key={row.month}>
              <rect
                x={groupX - barW - 2}
                y={baseY - incomeH}
                width={barW}
                height={incomeH}
                fill="var(--gold)"
                rx="1.5"
              />
              <rect
                x={groupX + 2}
                y={baseY - expenseH}
                width={barW}
                height={expenseH}
                fill="var(--rose)"
                rx="1.5"
              />
              <text
                x={groupX}
                y={height - 6}
                textAnchor="middle"
                fontFamily="IBM Plex Mono"
                fontSize="9"
                fill="var(--ink-faint)"
              >
                {formatMonth(row.month)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
