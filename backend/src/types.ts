export type TransactionType = "income" | "expense";

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number; // always positive; sign is implied by `type`
  description: string;
  category: string;
  date: string; // ISO date, e.g. 2026-07-14
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null; // soft delete, enables "undo"
}

export interface CreateTransactionInput {
  type: TransactionType;
  amount: number;
  description: string;
  category: string;
  date: string;
}

export type UpdateTransactionInput = Partial<CreateTransactionInput>;

export interface CategorySuggestion {
  category: string;
  confidence: number; // 0..1
  source: "learned" | "keyword" | "fallback";
}

export interface DuplicateWarning {
  possibleDuplicate: boolean;
  matchedTransactionId?: string;
  reason?: string;
}
