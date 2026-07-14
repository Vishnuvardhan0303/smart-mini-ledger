# Smart Mini-Ledger

A lightweight full-stack personal finance ledger, built for the **Bytex Fresher Challenge**.
Add income/expense transactions, get automatic category suggestions that improve the more
you use the app, see a spend breakdown and a 6-month trend — all backed by a real **MySQL**
database (no ORM, no SQLite, just SQL you can open in MySQL Workbench and inspect directly).

---

## 1. Tech stack

| Layer     | Choice                                                   |
|-----------|-----------------------------------------------------------|
| Frontend  | React 18 + TypeScript (Vite), hand-rolled CSS design system |
| Backend   | Node.js + Express (TypeScript)                            |
| Database  | **MySQL** via `mysql2` (parameterized queries, connection pool) |
| Charts    | Hand-rolled inline SVG — no charting library               |

No Next.js was used for this challenge specifically (a Vite SPA was a faster fit for a
scoped assignment), but the code is plain React/TypeScript and would drop into a Next.js
app with minimal changes if that's preferred for the role's actual stack.

---

## 2. Getting started (with MySQL Workbench)

### Prerequisites
- Node.js 18+
- A running local MySQL server (the one MySQL Workbench connects to)

### 2.1 Create the database
You have two options — pick whichever you're more comfortable with:

**Option A — let the app do it:**
```bash
cd backend
cp .env.example .env       # then edit .env with your MySQL username/password
npm install
npm run db:init            # runs schema.sql against your MySQL server
```

**Option B — run it yourself in MySQL Workbench:**
Open `backend/schema.sql` in Workbench and execute it. It creates the
`smart_mini_ledger` database and two tables: `transactions` and `category_learning`.

### 2.2 Start the backend
```bash
cd backend
npm run dev
```
Runs on `http://localhost:4000`. On startup it checks the DB connection and tells you
clearly if `.env` is wrong or MySQL isn't running.

### 2.3 Start the frontend
```bash
cd frontend
npm install
npm run dev
```
Runs on `http://localhost:5173` and proxies `/api/*` to the backend.

---

## 3. Architecture

```
backend/
  schema.sql                 SQL schema (open directly in MySQL Workbench)
  src/
    config.ts                env var loading
    db.ts                    mysql2 connection pool
    scripts/initDb.ts        one-off "npm run db:init" runner
    repositories/
      transactionRepository.ts   all transaction SQL (CRUD, filters, summary aggregation)
      categoryRepository.ts      self-learning category suggestion engine
    middleware/
      validate.ts             request validation (no library, explicit rules)
      errorHandler.ts          AppError + centralized error responses
    routes/                   thin Express route handlers
frontend/
  src/
    api.ts                    typed fetch client
    components/                UI split by responsibility (form, list, charts, toasts)
```

### Data model
- `transactions` — one row per entry. Deletes are **soft deletes** (`deleted_at`), which
  is what makes the "Undo" toast in the UI possible.
- `category_learning` — a `keyword -> category` weight table. Every time you save or
  correct a transaction's category, the words in its description get a small weight bump
  toward that category, in real SQL rows you can query yourself.

---

## 4. The unique twist: a category classifier that learns from *your* data, in SQL

Off-the-shelf, an AI assistant will happily generate a fixed `if (description.includes("uber")) category = "Transport"` keyword list. That's the cold-start fallback here too (`SEED_KEYWORDS` in `categoryRepository.ts`) — but it's not the interesting part.

The interesting part is `category_learning`: every accepted or corrected category gets
written back as `(keyword, category, weight)` rows via
`INSERT ... ON DUPLICATE KEY UPDATE weight = weight + 1`. The suggestion endpoint queries
this table **before** falling back to the seed dictionary, so the more you use the ledger,
the more it suggests categories the way *you* actually categorize things — not a generic
guess. You can literally open `category_learning` in MySQL Workbench after using the app
for a bit and watch the weights accumulate.

Paired with that: soft-delete + undo, and advisory duplicate detection (same amount +
description within a 3-day window triggers a warning banner, not a hard block, since
recurring charges like a daily coffee shouldn't be treated as errors).

---

## 5. AI tools used, and where they fell short

**Tools used:** Claude, used conversationally to scaffold boilerplate (Express route
skeletons, the React component shells, CSS reset) and to think through edge cases out loud.

Being specific about where AI output needed correction, rather than just asserting
"AI helped a lot":

- **Concurrency bug in the first storage draft.** An early version of this project (before
  settling on MySQL) used a JSON file for storage, generated with a naive
  read-file → mutate → write-file pattern. Two near-simultaneous requests could race and
  the second write would silently clobber the first — a classic lost-update bug that's
  easy to miss in a demo but real under load. Moving to MySQL sidesteps this class of bug
  entirely (the connection pool and the database itself serialize concurrent writes
  correctly), which is one of the reasons this version uses a real database instead of
  a flat file.

- **SQL injection risk.** A first-pass AI draft of the filter/search query built the
  `WHERE` clause with template-literal string concatenation
  (`` `WHERE description LIKE '%${search}%'` ``). That's injectable. Every query in
  `transactionRepository.ts` was rewritten to use parameterized placeholders (`?`) instead,
  including the dynamic `WHERE` clause built from optional filters.

- **Category matching was too naive.** The first suggestion logic was exact
  case-sensitive substring matching against a fixed list, so "Ordered from SWIGGY" wouldn't
  match "swiggy". It also had no way to improve — every user got the same static guesses
  forever. The fix was two-fold: normalize/tokenize descriptions before matching, and add
  the `category_learning` table so suggestions actually adapt per-user over time (see
  Section 4).

- **Duplicate handling was all-or-nothing.** An early pass either didn't check for
  duplicates at all, or (in a later iteration) blocked the save outright on any repeat
  amount — which would have made logging a recurring ₹150 auto-rickshaw fare annoying.
  The final version treats it as advisory: warn, let the user confirm.

- **Silent failures.** Generated Express handlers sometimes didn't distinguish between
  "not found," "invalid input," and "server error" — everything just fell through as a
  generic 500. Handlers now throw a typed `AppError` with the right HTTP status, caught by
  one central `errorHandler` middleware, so the frontend can show useful messages instead
  of a blank failure toast.

- **Chart library bloat.** The first instinct (mine and the AI's) was to reach for a
  charting library for two small charts. For a dataset this size, a library is a lot of
  dependency weight and generic visual style for two charts. Both charts here are hand-rolled
  inline SVG instead — smaller bundle, and they actually match the ledger's visual design
  rather than a library's default theme.

---

## 6. API reference

| Method | Path                              | Description                                  |
|--------|------------------------------------|-----------------------------------------------|
| GET    | `/api/transactions`                | List, with `page`, `pageSize`, `type`, `category`, `search`, `dateFrom`, `dateTo` |
| POST   | `/api/transactions`                | Create. Add `?confirmDuplicate=true` to bypass the duplicate warning |
| PUT    | `/api/transactions/:id`            | Partial update                                |
| DELETE | `/api/transactions/:id`            | Soft delete                                   |
| POST   | `/api/transactions/:id/restore`    | Undo a soft delete                            |
| GET    | `/api/summary`                     | Totals, category breakdown, 6-month trend     |
| GET    | `/api/categories/suggest?description=` | Category suggestion for a given description |

---

## 7. Possible next steps
- Auth (this is currently a single-user ledger)
- CSV import/export
- Recurring transaction templates
- Unit tests around `categoryRepository`'s tokenizer and the duplicate-detection window
