import { AppError } from "./errorHandler.js";
import type { CreateTransactionInput, UpdateTransactionInput } from "../types.js";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidType(value: unknown): value is "income" | "expense" {
  return value === "income" || value === "expense";
}

export function validateCreateTransaction(body: unknown): CreateTransactionInput {
  if (typeof body !== "object" || body === null) {
    throw new AppError("Request body must be a JSON object.");
  }
  const b = body as Record<string, unknown>;
  const errors: string[] = [];

  if (!isValidType(b.type)) errors.push('"type" must be "income" or "expense".');

  const amount = Number(b.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    errors.push('"amount" must be a positive number.');
  }

  const description = typeof b.description === "string" ? b.description.trim() : "";
  if (!description) errors.push('"description" is required.');
  if (description.length > 255) errors.push('"description" must be 255 characters or fewer.');

  const category = typeof b.category === "string" ? b.category.trim() : "";
  if (!category) errors.push('"category" is required.');

  const date = typeof b.date === "string" ? b.date : "";
  if (!DATE_RE.test(date)) errors.push('"date" must be in YYYY-MM-DD format.');

  if (errors.length > 0) {
    throw new AppError("Validation failed.", 422, errors);
  }

  return {
    type: b.type as "income" | "expense",
    amount: Math.round(amount * 100) / 100,
    description,
    category,
    date,
  };
}

export function validateUpdateTransaction(body: unknown): UpdateTransactionInput {
  if (typeof body !== "object" || body === null) {
    throw new AppError("Request body must be a JSON object.");
  }
  const b = body as Record<string, unknown>;
  const errors: string[] = [];
  const result: UpdateTransactionInput = {};

  if (b.type !== undefined) {
    if (!isValidType(b.type)) errors.push('"type" must be "income" or "expense".');
    else result.type = b.type;
  }
  if (b.amount !== undefined) {
    const amount = Number(b.amount);
    if (!Number.isFinite(amount) || amount <= 0) errors.push('"amount" must be a positive number.');
    else result.amount = Math.round(amount * 100) / 100;
  }
  if (b.description !== undefined) {
    const description = typeof b.description === "string" ? b.description.trim() : "";
    if (!description) errors.push('"description" cannot be empty.');
    else result.description = description;
  }
  if (b.category !== undefined) {
    const category = typeof b.category === "string" ? b.category.trim() : "";
    if (!category) errors.push('"category" cannot be empty.');
    else result.category = category;
  }
  if (b.date !== undefined) {
    if (typeof b.date !== "string" || !DATE_RE.test(b.date)) {
      errors.push('"date" must be in YYYY-MM-DD format.');
    } else {
      result.date = b.date;
    }
  }

  if (errors.length > 0) {
    throw new AppError("Validation failed.", 422, errors);
  }

  return result;
}
