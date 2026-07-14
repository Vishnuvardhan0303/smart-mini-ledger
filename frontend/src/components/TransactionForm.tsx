import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { api, ApiError, isDuplicateResponse } from "../api";
import type { CreateTransactionInput, TransactionType } from "../types";
import { useToast } from "./Toast";

const TODAY = new Date().toISOString().slice(0, 10);

interface Props {
  onCreated: () => void;
}

export function TransactionForm({ onCreated }: Props) {
  const { push } = useToast();
  const [type, setType] = useState<TransactionType>("expense");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [date, setDate] = useState(TODAY);
  const [categoryTouched, setCategoryTouched] = useState(false);
  const [suggestion, setSuggestion] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [pendingDuplicate, setPendingDuplicate] = useState<CreateTransactionInput | null>(null);

  const debounceRef = useRef<number | undefined>(undefined);

  // Debounced smart-category suggestion: fires ~400ms after the user stops
  // typing a description, so we're not hammering the API on every keystroke.
  useEffect(() => {
    if (categoryTouched || description.trim().length < 3) {
      setSuggestion(null);
      return;
    }
    window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(async () => {
      try {
        const result = await api.suggestCategory(description.trim());
        if (result.category !== "Uncategorized" && result.confidence > 0) {
          setSuggestion(result.category);
        } else {
          setSuggestion(null);
        }
      } catch {
        setSuggestion(null);
      }
    }, 400);
    return () => window.clearTimeout(debounceRef.current);
  }, [description, categoryTouched]);

  function resetForm() {
    setAmount("");
    setDescription("");
    setCategory("");
    setCategoryTouched(false);
    setSuggestion(null);
    setDate(TODAY);
  }

  async function submit(confirmDuplicate: boolean) {
    const input: CreateTransactionInput = {
      type,
      amount: Number(amount),
      description: description.trim(),
      category: (category || suggestion || "Uncategorized").trim(),
      date,
    };

    setSubmitting(true);
    setErrors([]);
    try {
      await api.createTransaction(input, confirmDuplicate);
      resetForm();
      setPendingDuplicate(null);
      onCreated();
      push({ message: "Transaction logged.", tone: "default" });
    } catch (err) {
      if (!confirmDuplicate && isDuplicateResponse(err)) {
        setPendingDuplicate(input);
        return;
      }
      if (err instanceof ApiError && Array.isArray(err.details)) {
        setErrors(err.details as string[]);
      } else {
        push({ message: "Could not save that transaction.", tone: "error" });
      }
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    submit(false);
  }

  return (
    <div className="panel">
      <h3 className="panel-title">Log a transaction</h3>
      <form className="txn-form" onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="type">Type</label>
          <div className="type-toggle" id="type">
            <button
              type="button"
              data-type="income"
              className={type === "income" ? "active" : ""}
              onClick={() => setType("income")}
            >
              Income
            </button>
            <button
              type="button"
              data-type="expense"
              className={type === "expense" ? "active" : ""}
              onClick={() => setType("expense")}
            >
              Expense
            </button>
          </div>
        </div>

        <div className="field">
          <label htmlFor="amount">Amount</label>
          <input
            id="amount"
            name="amount"
            type="number"
            min="0"
            step="0.01"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="date">Date</label>
          <input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </div>

        <div className="field wide">
          <label htmlFor="description">Description</label>
          <input
            id="description"
            placeholder="e.g. Swiggy dinner order"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
          />
          <div className="suggestion-hint">
            {suggestion && (
              <>
                Suggested category:{" "}
                <button
                  type="button"
                  onClick={() => {
                    setCategory(suggestion);
                    setCategoryTouched(true);
                  }}
                  style={{
                    background: "none",
                    border: "none",
                    color: "var(--focus)",
                    cursor: "pointer",
                    padding: 0,
                    fontFamily: "var(--font-mono)",
                    textDecoration: "underline",
                  }}
                >
                  {suggestion}
                </button>
              </>
            )}
          </div>
        </div>

        <div className="field">
          <label htmlFor="category">Category</label>
          <input
            id="category"
            placeholder={suggestion ?? "e.g. Food & Dining"}
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setCategoryTouched(true);
            }}
          />
        </div>

        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? "Saving…" : "Add entry"}
        </button>
      </form>

      {errors.length > 0 && (
        <div className="validation-errors">{errors.join(" ")}</div>
      )}

      {pendingDuplicate && (
        <div className="duplicate-banner">
          <span>
            This looks like a possible duplicate — same amount and description logged in the last few
            days. Save it anyway?
          </span>
          <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
            <button className="btn" onClick={() => setPendingDuplicate(null)}>
              Cancel
            </button>
            <button className="btn btn-primary" onClick={() => submit(true)}>
              Save anyway
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
