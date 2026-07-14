import { useEffect, useState } from "react";
import { api } from "../api";
import type { ListFilters } from "../api";
import type { Transaction } from "../types";
import { useToast } from "./Toast";

function formatMoney(n: number): string {
  return n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatDate(iso: string): string {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

interface Props {
  refreshKey: number;
  onChanged: () => void;
}

export function TransactionList({ refreshKey, onChanged }: Props) {
  const { push } = useToast();
  const [items, setItems] = useState<Transaction[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [type, setType] = useState<ListFilters["type"] | "">("");
  const pageSize = 8;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .listTransactions({
        page,
        pageSize,
        search: search || undefined,
        type: type || undefined,
      })
      .then((res) => {
        if (cancelled) return;
        setItems(res.items);
        setTotal(res.total);
      })
      .catch(() => {
        if (!cancelled) push({ message: "Could not load transactions.", tone: "error" });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey, page, search, type]);

  async function handleDelete(txn: Transaction) {
    try {
      await api.deleteTransaction(txn.id);
      setItems((prev) => prev.filter((t) => t.id !== txn.id));
      setTotal((t) => t - 1);
      push({
        message: `Deleted "${txn.description}".`,
        tone: "default",
        actionLabel: "Undo",
        onAction: async () => {
          try {
            await api.restoreTransaction(txn.id);
            onChanged();
            push({ message: "Restored.", tone: "default" });
          } catch {
            push({ message: "Could not restore that entry.", tone: "error" });
          }
        },
      });
      onChanged();
    } catch {
      push({ message: "Could not delete that entry.", tone: "error" });
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="panel">
      <h3 className="panel-title">
        Transactions <span className="count">{total}</span>
      </h3>

      <div className="filters-row">
        <input
          placeholder="Search description…"
          value={search}
          onChange={(e) => {
            setPage(1);
            setSearch(e.target.value);
          }}
          style={{ flex: 1, minWidth: 160 }}
        />
        <select
          value={type}
          onChange={(e) => {
            setPage(1);
            setType(e.target.value as ListFilters["type"] | "");
          }}
        >
          <option value="">All types</option>
          <option value="income">Income</option>
          <option value="expense">Expense</option>
        </select>
      </div>

      {loading ? (
        <div className="empty-state">Loading…</div>
      ) : items.length === 0 ? (
        <div className="empty-state">
          {search || type ? "No transactions match those filters." : "No transactions yet — add your first entry above."}
        </div>
      ) : (
        <table className="ledger-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Description</th>
              <th>Category</th>
              <th className="num">Amount</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {items.map((txn) => (
              <tr key={txn.id}>
                <td style={{ color: "var(--ink-faint)", fontFamily: "var(--font-mono)", fontSize: 12 }}>
                  {formatDate(txn.date)}
                </td>
                <td>{txn.description}</td>
                <td>
                  <span className="category-pill">{txn.category}</span>
                </td>
                <td className={`num ${txn.type}`}>
                  {txn.type === "income" ? "+" : "−"}
                  {formatMoney(txn.amount)}
                </td>
                <td>
                  <div className="row-actions">
                    <button
                      className="icon-btn"
                      title="Delete"
                      aria-label={`Delete ${txn.description}`}
                      onClick={() => handleDelete(txn)}
                    >
                      ✕
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {totalPages > 1 && (
        <div className="pagination">
          <button className="btn btn-ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            ← Prev
          </button>
          <span>
            Page {page} of {totalPages}
          </span>
          <button
            className="btn btn-ghost"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
}
