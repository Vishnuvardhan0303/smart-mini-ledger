-- Smart Mini-Ledger schema
-- Run this against a MySQL server (e.g. via MySQL Workbench, or `npm run db:init`
-- from the backend folder, which executes this file for you).

CREATE DATABASE IF NOT EXISTS smart_mini_ledger
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE smart_mini_ledger;

CREATE TABLE IF NOT EXISTS transactions (
  id           CHAR(36)        NOT NULL PRIMARY KEY,
  type         ENUM('income','expense') NOT NULL,
  amount       DECIMAL(12,2)   NOT NULL,
  description  VARCHAR(255)    NOT NULL,
  category     VARCHAR(100)    NOT NULL,
  txn_date     DATE            NOT NULL,
  created_at   DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at   DATETIME        NULL,
  CONSTRAINT chk_amount_positive CHECK (amount >= 0),
  INDEX idx_txn_date (txn_date),
  INDEX idx_category (category),
  INDEX idx_deleted_at (deleted_at),
  INDEX idx_type (type)
) ENGINE=InnoDB;

-- Self-learning keyword -> category associations. Every time a user accepts
-- or corrects a category suggestion, the relevant keyword's weight for that
-- category is nudged up, so suggestions improve the more the ledger is used.
CREATE TABLE IF NOT EXISTS category_learning (
  keyword     VARCHAR(100) NOT NULL,
  category    VARCHAR(100) NOT NULL,
  weight      INT          NOT NULL DEFAULT 1,
  updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (keyword, category)
) ENGINE=InnoDB;
