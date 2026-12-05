
export type TransactionKind = "income" | "expense";

export interface Transaction {
  id: string;
  kind: TransactionKind;
  amount: number;
  category: string;
  note: string;
  paymentMethod: string;
  occurredAt: string;
  createdAt: string;
  syncStatus: "pending" | "synced";
}

export interface Budget {
  id: string;
  category: string;
  amount: number;
  month: string;
  createdAt: string;
}

export type LoanDirection = "lent" | "borrowed";

export interface Loan {
  id: string;
  direction: LoanDirection;
  person: string;
  amount: number;
  date: string;
  dueDate: string;
  note: string;
  createdAt: string;
}

export interface Repayment {
  id: string;
  loanId: string;
  amount: number;
  date: string;
  note: string;
  createdAt: string;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  targetDate: string;
  description: string;
  createdAt: string;
}

export type SavingsEntryType = "deposit" | "withdrawal";

export interface SavingsEntry {
  id: string;
  goalId: string;
  type: SavingsEntryType;
  amount: number;
  date: string;
  note: string;
  createdAt: string;
}
