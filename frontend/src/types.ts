export type TransactionType = "income" | "expense";

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  description: string;
  category: string;
  date: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface CreateTransactionInput {
  type: TransactionType;
  amount: number;
  description: string;
  category: string;
  date: string;
}

export interface ListResult {
  items: Transaction[];
  total: number;
  page: number;
  pageSize: number;
}

export interface CategorySuggestion {
  category: string;
  confidence: number;
  source: "learned" | "keyword" | "fallback";
}

export interface DuplicateResponse {
  possibleDuplicate: true;
  matchedTransactionId: string;
  reason: string;
}

export interface Summary {
  totalIncome: number;
  totalExpense: number;
  balance: number;
  byCategory: { category: string; type: TransactionType; total: number }[];
  monthlyTrend: { month: string; income: number; expense: number }[];
}
