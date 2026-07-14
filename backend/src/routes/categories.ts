import { Router } from "express";
import { asyncHandler, AppError } from "../middleware/errorHandler.js";
import { suggestCategory } from "../repositories/categoryRepository.js";

export const categoriesRouter = Router();

categoriesRouter.get(
  "/suggest",
  asyncHandler(async (req, res) => {
    const description = (req.query.description as string | undefined)?.trim();
    if (!description) {
      throw new AppError('Query param "description" is required.');
    }
    const suggestion = await suggestCategory(description);
    res.json(suggestion);
  })
);
