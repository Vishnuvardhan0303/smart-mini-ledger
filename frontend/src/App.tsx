import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import type { Summary } from "./types";
import { ToastProvider } from "./components/Toast";
import { SummaryTape } from "./components/SummaryTape";
import { CategoryDonut } from "./components/CategoryDonut";
import { TrendChart } from "./components/TrendChart";
import { TransactionForm } from "./components/TransactionForm";
import { TransactionList } from "./components/TransactionList";

function useTheme() {
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    return (localStorage.getItem("smart-ledger-theme") as "dark" | "light") ?? "dark";
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("smart-ledger-theme", theme);
  }, [theme]);

  return { theme, toggle: () => setTheme((t) => (t === "dark" ? "light" : "dark")) };
}

function AppInner() {
  const { theme, toggle } = useTheme();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = useCallback(() => setRefreshKey((k) => k + 1), []);

  useEffect(() => {
    api.getSummary().then(setSummary).catch(() => setSummary(null));
  }, [refreshKey]);

  return (
    <div className="app-shell">
      <header className="ledger-header">
        <h1 className="ledger-title">
          <span className="eyebrow">Bytex Fresher Challenge</span>
          Smart Mini-Ledger
        </h1>
        <button className="theme-toggle" onClick={toggle}>
          {theme === "dark" ? "☀ Light" : "● Dark"}
        </button>
      </header>

      <SummaryTape summary={summary} />

      <TransactionForm onCreated={refresh} />

      <div className="charts-row">
        <CategoryDonut summary={summary} />
        <TrendChart summary={summary} />
      </div>

      <TransactionList refreshKey={refreshKey} onChanged={refresh} />

      <p className="footer-note">
        Built with Node.js / Express, MySQL, and React — ledger data persists in a real MySQL database.
      </p>
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AppInner />
    </ToastProvider>
  );
}
