import express from "express";
import cors from "cors";
import { config } from "./config.js";
import { assertDbConnection } from "./db.js";
import { transactionsRouter } from "./routes/transactions.js";
import { summaryRouter } from "./routes/summary.js";
import { categoriesRouter } from "./routes/categories.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";

const app = express();

app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/transactions", transactionsRouter);
app.use("/api/summary", summaryRouter);
app.use("/api/categories", categoriesRouter);

app.use(notFoundHandler);
app.use(errorHandler);

async function start() {
  try {
    await assertDbConnection();
    console.log("Connected to MySQL.");
  } catch (err) {
    console.error(
      "Could not connect to MySQL. Make sure MySQL is running and your backend/.env is correct, " +
        'then run "npm run db:init" to create the database and tables.'
    );
    console.error(err);
    process.exit(1);
  }

  app.listen(config.port, () => {
    console.log(`Smart Mini-Ledger API listening on http://localhost:${config.port}`);
  });
}

start();
