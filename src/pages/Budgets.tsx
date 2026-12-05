
import { useState, type FormEvent } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Pencil,
  Plus,
  Trash2,
  Wallet
} from "lucide-react";

import { db } from "../lib/db";
import { formatBDT } from "../lib/money";
import type { Budget } from "../types";

const categories = [
  "Food",
  "Transportation",
  "Shopping",
  "Education",
  "Personal care",
  "Health",
  "Bills",
  "Other"
];

function getCurrentMonth() {
  const date = new Date();

  return `${date.getFullYear()}-${String(
    date.getMonth() + 1
  ).padStart(2, "0")}`;
}

export default function Budgets() {
  const month = getCurrentMonth();

  const budgets = useLiveQuery(
    () => db.budgets.where("month").equals(month).toArray(),
    [month]
  ) ?? [];

  const expenses = useLiveQuery(
    () => db.transactions
      .where("kind")
      .equals("expense")
      .toArray(),
    []
  ) ?? [];

  const [category, setCategory] = useState("Food");
  const [amount, setAmount] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  function getSpent(categoryName: string) {
    return expenses
      .filter(transaction =>
        transaction.category === categoryName &&
        transaction.occurredAt.startsWith(month)
      )
      .reduce((total, transaction) =>
        total + transaction.amount, 0
      );
  }

  async function saveBudget(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const value = Number(amount);

    if (!Number.isFinite(value) || value <= 0) {
      setError("Enter a valid amount greater than zero.");
      return;
    }

    const existing = budgets.find(
      budget => budget.category === category
    );

    const budget: Budget = {
      id: editingId ?? existing?.id ?? crypto.randomUUID(),
      category,
      amount: Math.round(value * 100) / 100,
      month,
      createdAt: existing?.createdAt ?? new Date().toISOString()
    };

    try {
      await db.budgets.put(budget);

      setAmount("");
      setEditingId(null);
      setError("");
    } catch {
      setError("Could not save this budget. Please try again.");
    }
  }

  function editBudget(budget: Budget) {
    setCategory(budget.category);
    setAmount(String(budget.amount));
    setEditingId(budget.id);
    setError("");
  }

  async function deleteBudget(id: string) {
    if (window.confirm("Are you sure you want to delete this budget?")) {
      await db.budgets.delete(id);

      if (editingId === id) {
        setEditingId(null);
        setAmount("");
      }
    }
  }

  const totalBudget = budgets.reduce(
    (sum, budget) => sum + budget.amount, 0
  );

  const totalSpent = budgets.reduce(
    (sum, budget) => sum + getSpent(budget.category), 0
  );

  const remaining = totalBudget - totalSpent;

  const monthLabel = new Date(`${month}-01T12:00:00`).toLocaleDateString(
    "en-US",
    { month: "long", year: "numeric" }
  );

  return (
    <div className="page">
      <header className="topbar">
        <div>
          <p className="eyebrow">YOUR FINANCIAL PLAN</p>
          <h1>Budgets</h1>
          <p className="muted">
            Plan your spending and stay in control.
          </p>
        </div>
      </header>

      <div className="metrics-grid">
        <article className="metric-card">
          <div className="metric-top">Total budget</div>
          <strong className="metric-value">
            {formatBDT(totalBudget)}
          </strong>
          <span className="metric-change">This month</span>
        </article>

        <article className="metric-card">
          <div className="metric-top">Total spent</div>
          <strong className="metric-value">
            {formatBDT(totalSpent)}
          </strong>
          <span className="metric-change">Against your budgets</span>
        </article>

        <article className="metric-card">
          <div className="metric-top">Remaining</div>
          <strong className="metric-value">
            {formatBDT(remaining)}
          </strong>
          <span className="metric-change">Budget minus spending</span>
        </article>
      </div>

      <section className="panel budget-form-panel">
        <div className="panel-heading">
          <div>
            <h2>{editingId ? "Edit budget" : "Create a budget"}</h2>
            <p className="muted">
              Set a monthly spending limit for a category.
            </p>
          </div>
        </div>

        <form className="quick-form" onSubmit={saveBudget}>
          <select
            value={category}
            onChange={event => setCategory(event.target.value)}
          >
            {categories.map(item => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>

          <input
            type="number"
            min="0.01"
            step="0.01"
            placeholder="Monthly limit (BDT)"
            value={amount}
            onChange={event => setAmount(event.target.value)}
            required
          />

          <button type="submit" className="primary-button">
            <Plus size={15} />
            {editingId ? "Update budget" : "Create budget"}
          </button>

          {editingId && (
            <button
              type="button"
              className="secondary-button"
              onClick={() => {
                setEditingId(null);
                setAmount("");
                setError("");
              }}
            >
              Cancel
            </button>
          )}
        </form>

        {error && <p className="form-error">{error}</p>}
      </section>

      <section className="panel budget-list-panel">
        <div className="panel-heading">
          <div>
            <h2>Monthly category budgets</h2>
            <p className="muted">{monthLabel}</p>
          </div>
        </div>

        {budgets.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">
              <Wallet size={22} />
            </div>
            <strong>No budgets yet</strong>
            <p>
              Create your first category budget to track spending.
            </p>
          </div>
        ) : (
          <div className="budget-list">
            {budgets.map(budget => {
              const spent = getSpent(budget.category);
              const percentage = (spent / budget.amount) * 100;
              const progress = Math.min(percentage, 100);
              const left = budget.amount - spent;

              const status =
                percentage >= 100 ? "Over budget" :
                percentage >= 85 ? "Critical spending" :
                percentage >= 75 ? "Approaching limit" :
                "On track";

              const statusClass =
                percentage >= 100 ? "over" :
                percentage >= 85 ? "critical" :
                percentage >= 75 ? "warning" :
                "normal";

              return (
                <article className="budget-item" key={budget.id}>
                  <div className="budget-item-heading">
                    <div>
                      <strong>{budget.category}</strong>
                      <p className="muted">
                        {formatBDT(spent)} spent of {formatBDT(budget.amount)}
                      </p>
                    </div>

                    <div className="row-actions">
                      <button
                        type="button"
                        className="small-icon-button"
                        aria-label="Edit budget"
                        onClick={() => editBudget(budget)}
                      >
                        <Pencil size={15} />
                      </button>

                      <button
                        type="button"
                        className="small-icon-button danger"
                        aria-label="Delete budget"
                        onClick={() => deleteBudget(budget.id)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  <div className="budget-progress">
                    <div
                      className={`budget-progress-fill ${statusClass}`}
                      style={{ width: `${progress}%` }}
                    />
                  </div>

                  <div className="budget-item-footer">
                    <span className={`budget-status ${statusClass}`}>
                      {Math.round(percentage)}% used · {status}
                    </span>

                    <strong>
                      {left >= 0
                        ? `${formatBDT(left)} left`
                        : `${formatBDT(Math.abs(left))} over`}
                    </strong>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
