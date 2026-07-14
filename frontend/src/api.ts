import type {
  CategorySuggestion,
  CreateTransactionInput,
  DuplicateResponse,
  ListResult,
  Summary,
  Transaction,
} from "./types";

export class ApiError extends Error {
  status: number;
  details?: unknown;
  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const body = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new ApiError(body.error ?? "Request failed", res.status, body.details ?? body);
  }
  return body as T;
}

export interface ListFilters {
  type?: "income" | "expense";
  category?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  pageSize?: number;
}

export const api = {
  listTransactions(filters: ListFilters = {}): Promise<ListResult> {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== "") params.set(k, String(v));
    });
    return request(`/transactions?${params.toString()}`);
  },

  createTransaction(
    input: CreateTransactionInput,
    confirmDuplicate = false
  ): Promise<Transaction> {
    const qs = confirmDuplicate ? "?confirmDuplicate=true" : "";
    return request(`/transactions${qs}`, {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  updateTransaction(id: string, input: Partial<CreateTransactionInput>): Promise<Transaction> {
    return request(`/transactions/${id}`, {
      method: "PUT",
      body: JSON.stringify(input),
    });
  },

  deleteTransaction(id: string): Promise<void> {
    return request(`/transactions/${id}`, { method: "DELETE" });
  },

  restoreTransaction(id: string): Promise<Transaction> {
    return request(`/transactions/${id}/restore`, { method: "POST" });
  },

  suggestCategory(description: string): Promise<CategorySuggestion> {
    const params = new URLSearchParams({ description });
    return request(`/categories/suggest?${params.toString()}`);
  },

  getSummary(): Promise<Summary> {
    return request("/summary");
  },
};

export function isDuplicateResponse(err: unknown): err is ApiError & { details: DuplicateResponse } {
  return err instanceof ApiError && err.status === 409;
}
