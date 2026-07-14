import type { Summary } from "../types";

function formatMoney(n: number): string {
  return n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function SummaryTape({ summary }: { summary: Summary | null }) {
  return (
    <div className="ledger-tape">
      <div className="tape-cell">
        <div className="tape-label">Income</div>
        <div className="tape-value income">
          {summary ? `+${formatMoney(summary.totalIncome)}` : "—"}
        </div>
      </div>
      <div className="tape-cell">
        <div className="tape-label">Expense</div>
        <div className="tape-value expense">
          {summary ? `−${formatMoney(summary.totalExpense)}` : "—"}
        </div>
      </div>
      <div className="tape-cell">
        <div className="tape-label">Balance</div>
        <div className="tape-value" style={{ color: "var(--ink)" }}>
          {summary ? formatMoney(summary.balance) : "—"}
        </div>
      </div>
    </div>
  );
}
