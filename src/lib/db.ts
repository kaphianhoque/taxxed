
import Dexie, { type EntityTable } from "dexie";

import type {
  Transaction,
  Budget,
  Loan,
  Repayment,
  SavingsGoal,
  SavingsEntry
} from "../types";

class TaxxedDatabase extends Dexie {
  transactions!: EntityTable<Transaction, "id">;
  budgets!: EntityTable<Budget, "id">;
  loans!: EntityTable<Loan, "id">;
  repayments!: EntityTable<Repayment, "id">;
  savingsGoals!: EntityTable<SavingsGoal, "id">;
  savingsEntries!: EntityTable<SavingsEntry, "id">;

  constructor() {
    super("taxxed-local");

    this.version(1).stores({
      transactions: "id, kind, category, occurredAt, syncStatus, createdAt"
    });

    this.version(2).stores({
      transactions:
        "id, kind, category, occurredAt, syncStatus, createdAt, paymentMethod"
    }).upgrade(async tx => {
      await tx.table("transactions").toCollection().modify(
        (item: Transaction) => {
          if (!item.paymentMethod) {
            item.paymentMethod = "";
          }
        }
      );
    });

    this.version(3).stores({
      transactions:
        "id, kind, category, occurredAt, syncStatus, createdAt, paymentMethod",
      budgets: "id, month, category"
    });

    this.version(4).stores({
      transactions:
        "id, kind, category, occurredAt, syncStatus, createdAt, paymentMethod",
      budgets: "id, month, category",
      loans: "id, direction, person, date, dueDate",
      repayments: "id, loanId, date"
    });

    this.version(5).stores({
      transactions:
        "id, kind, category, occurredAt, syncStatus, createdAt, paymentMethod",
      budgets: "id, month, category",
      loans: "id, direction, person, date, dueDate",
      repayments: "id, loanId, date",
      savingsGoals: "id, name, targetDate, createdAt",
      savingsEntries: "id, goalId, type, date, createdAt"
    });
  }
}

export const db = new TaxxedDatabase();
