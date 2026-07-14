import type { RowDataPacket } from "mysql2";
import { pool } from "../db.js";
import type { CategorySuggestion } from "../types.js";

/**
 * Seed keyword -> category map. This is deliberately small: it's just a
 * cold-start fallback for a brand-new ledger with no history yet. The real
 * "smart" part is `learnFromTransaction` below, which nudges weights in the
 * category_learning table every time a user accepts or corrects a
 * suggestion, so the dictionary effectively rewrites itself around how this
 * specific user actually spends and categorizes.
 */
const SEED_KEYWORDS: Record<string, string> = {
  uber: "Transport",
  ola: "Transport",
  petrol: "Transport",
  fuel: "Transport",
  metro: "Transport",
  swiggy: "Food & Dining",
  zomato: "Food & Dining",
  restaurant: "Food & Dining",
  cafe: "Food & Dining",
  coffee: "Food & Dining",
  grocery: "Groceries",
  supermarket: "Groceries",
  bigbasket: "Groceries",
  rent: "Housing",
  landlord: "Housing",
  electricity: "Utilities",
  water: "Utilities",
  wifi: "Utilities",
  internet: "Utilities",
  recharge: "Utilities",
  salary: "Salary",
  payroll: "Salary",
  stipend: "Salary",
  freelance: "Freelance",
  invoice: "Freelance",
  netflix: "Entertainment",
  spotify: "Entertainment",
  movie: "Entertainment",
  amazon: "Shopping",
  flipkart: "Shopping",
  myntra: "Shopping",
  pharmacy: "Health",
  hospital: "Health",
  doctor: "Health",
  insurance: "Insurance",
  emi: "Loan / EMI",
  loan: "Loan / EMI",
};

const STOPWORDS = new Set([
  "the", "a", "an", "for", "to", "of", "and", "on", "at", "in", "from",
]);

function tokenize(description: string): string[] {
  return description
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOPWORDS.has(w));
}

export async function suggestCategory(description: string): Promise<CategorySuggestion> {
  const tokens = tokenize(description);
  if (tokens.length === 0) {
    return { category: "Uncategorized", confidence: 0, source: "fallback" };
  }

  // 1. Check learned associations first — these reflect this user's actual
  //    history and should outrank the generic seed dictionary.
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT category, SUM(weight) as score
     FROM category_learning
     WHERE keyword IN (?)
     GROUP BY category
     ORDER BY score DESC
     LIMIT 1`,
    [tokens]
  );

  if (rows.length > 0) {
    const topScore = Number(rows[0].score);
    const confidence = Math.min(0.95, 0.4 + topScore / 20);
    return { category: rows[0].category, confidence, source: "learned" };
  }

  // 2. Fall back to the seed keyword dictionary for a cold start.
  for (const token of tokens) {
    if (SEED_KEYWORDS[token]) {
      return { category: SEED_KEYWORDS[token], confidence: 0.6, source: "keyword" };
    }
  }

  return { category: "Uncategorized", confidence: 0, source: "fallback" };
}

/**
 * Called after a transaction is created or its category is edited. Every
 * meaningful token in the description gets its weight toward `category`
 * incremented, so future descriptions with the same words suggest this
 * category more confidently next time.
 */
export async function learnFromTransaction(
  description: string,
  category: string
): Promise<void> {
  const tokens = tokenize(description);
  if (tokens.length === 0 || category === "Uncategorized") return;

  await Promise.all(
    tokens.map((token) =>
      pool.query(
        `INSERT INTO category_learning (keyword, category, weight)
         VALUES (?, ?, 1)
         ON DUPLICATE KEY UPDATE weight = weight + 1`,
        [token, category]
      )
    )
  );
}
