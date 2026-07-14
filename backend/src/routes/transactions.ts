import { Router } from "express";
import { asyncHandler, AppError } from "../middleware/errorHandler.js";
import { validateCreateTransaction, validateUpdateTransaction } from "../middleware/validate.js";
import * as transactions from "../repositories/transactionRepository.js";
import { learnFromTransaction } from "../repositories/categoryRepository.js";

export const transactionsRouter = Router();

transactionsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize) || 20));

    const result = await transactions.listTransactions({
      type: req.query.type as "income" | "expense" | undefined,
      category: req.query.category as string | undefined,
      search: req.query.search as string | undefined,
      dateFrom: req.query.dateFrom as string | undefined,
      dateTo: req.query.dateTo as string | undefined,
      page,
      pageSize,
    });

    res.json(result);
  })
);

transactionsRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const input = validateCreateTransaction(req.body);

    const skipDuplicateCheck = req.query.confirmDuplicate === "true";
    if (!skipDuplicateCheck) {
      const duplicate = await transactions.findPossibleDuplicate(input);
      if (duplicate) {
        res.status(409).json({
          possibleDuplicate: true,
          matchedTransactionId: duplicate.id,
          reason:
            "A transaction with the same amount and description was logged within the last 3 days.",
        });
        return;
      }
    }

    const created = await transactions.createTransaction(input);
    // Fire-and-forget learning: don't let a learning-table hiccup fail the request.
    learnFromTransaction(input.description, input.category).catch((err) =>
      console.error("Category learning failed:", err)
    );

    res.status(201).json(created);
  })
);

transactionsRouter.put(
  "/:id",
  asyncHandler(async (req, res) => {
    const input = validateUpdateTransaction(req.body);
    const updated = await transactions.updateTransaction(req.params.id, input);
    if (!updated) throw new AppError("Transaction not found.", 404);

    if (input.category || input.description) {
      learnFromTransaction(updated.description, updated.category).catch((err) =>
        console.error("Category learning failed:", err)
      );
    }

    res.json(updated);
  })
);

transactionsRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const ok = await transactions.softDeleteTransaction(req.params.id);
    if (!ok) throw new AppError("Transaction not found.", 404);
    res.status(204).send();
  })
);

transactionsRouter.post(
  "/:id/restore",
  asyncHandler(async (req, res) => {
    const restored = await transactions.restoreTransaction(req.params.id);
    if (!restored) throw new AppError("Transaction not found or not deleted.", 404);
    res.json(restored);
  })
);
