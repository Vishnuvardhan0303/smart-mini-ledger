import { randomUUID } from "crypto";
import type { RowDataPacket, ResultSetHeader } from "mysql2";
import { pool } from "../db.js";
import type {
  CreateTransactionInput,
  Transaction,
  UpdateTransactionInput,
} from "../types.js";

interface TransactionRow extends RowDataPacket {
  id: string;
  type: "income" | "expense";
  amount: string; // DECIMAL comes back as string from mysql2
  description: string;
  category: string;
  txn_date: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

function mapRow(row: TransactionRow): Transaction {
  return {
    id: row.id,
    type: row.type,
    amount: Number(row.amount),
    description: row.description,
    category: row.category,
    date: row.txn_date,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

export interface ListFilters {
  type?: "income" | "expense";
  category?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  page: number;
  pageSize: number;
}

export interface ListResult {
  items: Transaction[];
  total: number;
  page: number;
  pageSize: number;
}

export async function listTransactions(filters: ListFilters): Promise<ListResult> {
  const where: string[] = ["deleted_at IS NULL"];
  const params: unknown[] = [];

  if (filters.type) {
    where.push("type = ?");
    params.push(filters.type);
  }
  if (filters.category) {
    where.push("category = ?");
    params.push(filters.category);
  }
  if (filters.search) {
    where.push("description LIKE ?");
    params.push(`%${filters.search}%`);
  }
  if (filters.dateFrom) {
    where.push("txn_date >= ?");
    params.push(filters.dateFrom);
  }
  if (filters.dateTo) {
    where.push("txn_date <= ?");
    params.push(filters.dateTo);
  }

  const whereClause = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const offset = (filters.page - 1) * filters.pageSize;

  const [countRows] = await pool.query<RowDataPacket[]>(
    `SELECT COUNT(*) as total FROM transactions ${whereClause}`,
    params
  );
  const total = Number(countRows[0]?.total ?? 0);

  const [rows] = await pool.query<TransactionRow[]>(
    `SELECT * FROM transactions ${whereClause}
     ORDER BY txn_date DESC, created_at DESC
     LIMIT ? OFFSET ?`,
    [...params, filters.pageSize, offset]
  );

  return {
    items: rows.map(mapRow),
    total,
    page: filters.page,
    pageSize: filters.pageSize,
  };
}

export async function getTransactionById(id: string): Promise<Transaction | null> {
  const [rows] = await pool.query<TransactionRow[]>(
    "SELECT * FROM transactions WHERE id = ? AND deleted_at IS NULL",
    [id]
  );
  return rows[0] ? mapRow(rows[0]) : null;
}

/**
 * Looks for a recent transaction with the same amount + very similar
 * description, within a small date window. This is a soft/advisory check —
 * the client shows a warning but the user can still confirm and save. It
 * catches the common "did I already log this?" accidental double-entry
 * without being annoying about genuinely repeated charges (e.g. a daily
 * coffee), because it only flags close matches within a few days.
 */
export async function findPossibleDuplicate(
  input: CreateTransactionInput
): Promise<Transaction | null> {
  const [rows] = await pool.query<TransactionRow[]>(
    `SELECT * FROM transactions
     WHERE deleted_at IS NULL
       AND type = ?
       AND amount = ?
       AND ABS(DATEDIFF(txn_date, ?)) <= 3
       AND LOWER(description) = LOWER(?)
     ORDER BY txn_date DESC
     LIMIT 1`,
    [input.type, input.amount, input.date, input.description]
  );
  return rows[0] ? mapRow(rows[0]) : null;
}

export async function createTransaction(
  input: CreateTransactionInput
): Promise<Transaction> {
  const id = randomUUID();
  await pool.query<ResultSetHeader>(
    `INSERT INTO transactions (id, type, amount, description, category, txn_date)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [id, input.type, input.amount, input.description, input.category, input.date]
  );
  const created = await getTransactionById(id);
  if (!created) throw new Error("Failed to read back created transaction");
  return created;
}

export async function updateTransaction(
  id: string,
  input: UpdateTransactionInput
): Promise<Transaction | null> {
  const existing = await getTransactionById(id);
  if (!existing) return null;

  const next = {
    type: input.type ?? existing.type,
    amount: input.amount ?? existing.amount,
    description: input.description ?? existing.description,
    category: input.category ?? existing.category,
    date: input.date ?? existing.date,
  };

  await pool.query(
    `UPDATE transactions
     SET type = ?, amount = ?, description = ?, category = ?, txn_date = ?
     WHERE id = ? AND deleted_at IS NULL`,
    [next.type, next.amount, next.description, next.category, next.date, id]
  );

  return getTransactionById(id);
}

/** Soft delete: sets deleted_at instead of removing the row, so it can be undone. */
export async function softDeleteTransaction(id: string): Promise<boolean> {
  const [result] = await pool.query<ResultSetHeader>(
    "UPDATE transactions SET deleted_at = NOW() WHERE id = ? AND deleted_at IS NULL",
    [id]
  );
  return result.affectedRows > 0;
}

export async function restoreTransaction(id: string): Promise<Transaction | null> {
  const [result] = await pool.query<ResultSetHeader>(
    "UPDATE transactions SET deleted_at = NULL WHERE id = ? AND deleted_at IS NOT NULL",
    [id]
  );
  if (result.affectedRows === 0) return null;
  return getTransactionById(id);
}

export interface SummaryResult {
  totalIncome: number;
  totalExpense: number;
  balance: number;
  byCategory: { category: string; type: "income" | "expense"; total: number }[];
  monthlyTrend: { month: string; income: number; expense: number }[];
}

export async function getSummary(): Promise<SummaryResult> {
  const [totalsRows] = await pool.query<RowDataPacket[]>(
    `SELECT type, COALESCE(SUM(amount), 0) as total
     FROM transactions
     WHERE deleted_at IS NULL
     GROUP BY type`
  );

  let totalIncome = 0;
  let totalExpense = 0;
  for (const row of totalsRows) {
    if (row.type === "income") totalIncome = Number(row.total);
    if (row.type === "expense") totalExpense = Number(row.total);
  }

  const [categoryRows] = await pool.query<RowDataPacket[]>(
    `SELECT category, type, COALESCE(SUM(amount), 0) as total
     FROM transactions
     WHERE deleted_at IS NULL
     GROUP BY category, type
     ORDER BY total DESC`
  );

  const [trendRows] = await pool.query<RowDataPacket[]>(
    `SELECT DATE_FORMAT(txn_date, '%Y-%m') as month,
            type,
            COALESCE(SUM(amount), 0) as total
     FROM transactions
     WHERE deleted_at IS NULL
       AND txn_date >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
     GROUP BY month, type
     ORDER BY month ASC`
  );

  const trendMap = new Map<string, { income: number; expense: number }>();
  for (const row of trendRows) {
    const entry = trendMap.get(row.month) ?? { income: 0, expense: 0 };
    if (row.type === "income") entry.income = Number(row.total);
    if (row.type === "expense") entry.expense = Number(row.total);
    trendMap.set(row.month, entry);
  }

  return {
    totalIncome,
    totalExpense,
    balance: totalIncome - totalExpense,
    byCategory: categoryRows.map((r) => ({
      category: r.category,
      type: r.type,
      total: Number(r.total),
    })),
    monthlyTrend: Array.from(trendMap.entries()).map(([month, v]) => ({
      month,
      ...v,
    })),
  };
}
