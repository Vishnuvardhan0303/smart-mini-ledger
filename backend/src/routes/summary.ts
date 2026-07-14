import { Router } from "express";
import { asyncHandler } from "../middleware/errorHandler.js";
import { getSummary } from "../repositories/transactionRepository.js";

export const summaryRouter = Router();

summaryRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const summary = await getSummary();
    res.json(summary);
  })
);
