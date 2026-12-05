
import { useState, type FormEvent } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  CalendarDays,
  History,
  Pencil,
  PiggyBank,
  Plus,
  Target,
  Trash2,
  X
} from "lucide-react";

import { db } from "../lib/db";
import { formatBDT, formatDate } from "../lib/money";
import type {
  SavingsEntry,
  SavingsEntryType,
  SavingsGoal
} from "../types";

type GoalWithBalance = SavingsGoal & {
  deposited: number;
  withdrawn: number;
  balance: number;
  percentage: number;
};

function getTodayDate() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export default function Savings() {
  const goals = useLiveQuery(
    () => db.savingsGoals.orderBy("createdAt").reverse().toArray(),
    []
  ) ?? [];

  const entries = useLiveQuery(
    () => db.savingsEntries.orderBy("date").reverse().toArray(),
    []
  ) ?? [];

  const [goalName, setGoalName] = useState("");
  const [targetAmount, setTargetAmount] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [description, setDescription] = useState("");
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [goalError, setGoalError] = useState("");

  const [filter, setFilter] = useState("all");
  const [historyGoalId, setHistoryGoalId] = useState<string | null>(null);

  const [entryGoal, setEntryGoal] = useState<GoalWithBalance | null>(null);
  const [entryType, setEntryType] = useState<SavingsEntryType>("deposit");
  const [entryAmount, setEntryAmount] = useState("");
  const [entryDate, setEntryDate] = useState(getTodayDate());
  const [entryNote, setEntryNote] = useState("");
  const [entryError, setEntryError] = useState("");

  const goalRecords: GoalWithBalance[] = goals.map(goal => {
    const goalEntries = entries.filter(
      entry => entry.goalId === goal.id
    );

    const deposited = goalEntries
      .filter(entry => entry.type === "deposit")
      .reduce((total, entry) => total + entry.amount, 0);

    const withdrawn = goalEntries
      .filter(entry => entry.type === "withdrawal")
      .reduce((total, entry) => total + entry.amount, 0);

    const balance = deposited - withdrawn;

    return {
      ...goal,
      deposited,
      withdrawn,
      balance,
      percentage: goal.targetAmount > 0
        ? (balance / goal.targetAmount) * 100
        : 0
    };
  });

  const totalDeposited = entries
    .filter(entry => entry.type === "deposit")
    .reduce((total, entry) => total + entry.amount, 0);

  const totalWithdrawn = entries
    .filter(entry => entry.type === "withdrawal")
    .reduce((total, entry) => total + entry.amount, 0);

  const totalSavings = totalDeposited - totalWithdrawn;

  const activeGoals = goalRecords.filter(
    goal => goal.balance < goal.targetAmount
  );

  const completedGoals = goalRecords.filter(
    goal => goal.balance >= goal.targetAmount
  );

  const filteredGoals = goalRecords.filter(goal => {
    if (filter === "active") {
      return goal.balance < goal.targetAmount;
    }

    if (filter === "completed") {
      return goal.balance >= goal.targetAmount;
    }

    return true;
  });

  function resetGoalForm() {
    setGoalName("");
    setTargetAmount("");
    setTargetDate("");
    setDescription("");
    setEditingGoalId(null);
    setGoalError("");
  }

  async function saveGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setGoalError("");

    const value = Number(targetAmount);

    if (!goalName.trim()) {
      setGoalError("Please enter a goal name.");
      return;
    }

    if (!Number.isFinite(value) || value <= 0) {
      setGoalError("Enter a target amount greater than zero.");
      return;
    }

    if (targetDate && targetDate < getTodayDate() && !editingGoalId) {
      setGoalError("The target date cannot be in the past.");
      return;
    }

    const existingGoal = editingGoalId
      ? goals.find(goal => goal.id === editingGoalId)
      : undefined;

    const goal: SavingsGoal = {
      id: editingGoalId ?? crypto.randomUUID(),
      name: goalName.trim(),
      targetAmount: Math.round(value * 100) / 100,
      targetDate,
      description: description.trim(),
      createdAt: existingGoal?.createdAt ?? new Date().toISOString()
    };

    try {
      await db.savingsGoals.put(goal);
      resetGoalForm();
    } catch {
      setGoalError("Could not save this goal. Please try again.");
    }
  }

  function editGoal(goal: SavingsGoal) {
    setGoalName(goal.name);
    setTargetAmount(String(goal.targetAmount));
    setTargetDate(goal.targetDate);
    setDescription(goal.description);
    setEditingGoalId(goal.id);
    setGoalError("");

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function deleteGoal(goal: GoalWithBalance) {
    const confirmed = window.confirm(
      `Delete "${goal.name}" and all its deposit and withdrawal history?`
    );

    if (!confirmed) return;

    try {
      await db.transaction(
        "rw",
        db.savingsGoals,
        db.savingsEntries,
        async () => {
          await db.savingsEntries
            .where("goalId")
            .equals(goal.id)
            .delete();

          await db.savingsGoals.delete(goal.id);
        }
      );

      if (historyGoalId === goal.id) {
        setHistoryGoalId(null);
      }

      if (editingGoalId === goal.id) {
        resetGoalForm();
      }
    } catch {
      window.alert("Could not delete this goal. Please try again.");
    }
  }

  function openEntry(
    goal: GoalWithBalance,
    type: SavingsEntryType
  ) {
    setEntryGoal(goal);
    setEntryType(type);
    setEntryAmount("");
    setEntryDate(getTodayDate());
    setEntryNote("");
    setEntryError("");
  }

  async function saveEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!entryGoal) return;

    setEntryError("");

    const value = Number(entryAmount);

    if (!Number.isFinite(value) || value <= 0) {
      setEntryError("Enter an amount greater than zero.");
      return;
    }

    const roundedValue = Math.round(value * 100) / 100;

    const entry: SavingsEntry = {
      id: crypto.randomUUID(),
      goalId: entryGoal.id,
      type: entryType,
      amount: roundedValue,
      date: entryDate,
      note: entryNote.trim(),
      createdAt: new Date().toISOString()
    };

    try {
      await db.transaction(
        "rw",
        db.savingsGoals,
        db.savingsEntries,
        async () => {
          const latestGoal = await db.savingsGoals.get(entryGoal.id);

          if (!latestGoal) {
            throw new Error("This savings goal no longer exists.");
          }

          if (entryType === "withdrawal") {
            const latestEntries = await db.savingsEntries
              .where("goalId")
              .equals(entryGoal.id)
              .toArray();

            const currentBalance = latestEntries.reduce(
              (balance, item) =>
                balance +
                (item.type === "deposit" ? item.amount : -item.amount),
              0
            );

            if (roundedValue > currentBalance) {
              throw new Error(
                `You can withdraw up to ${formatBDT(Math.max(0, currentBalance))}.`
              );
            }
          }

          await db.savingsEntries.add(entry);
        }
      );

      setEntryGoal(null);
      setEntryAmount("");
      setEntryNote("");
      setEntryDate(getTodayDate());
      setEntryError("");
    } catch (error) {
      setEntryError(
        error instanceof Error
          ? error.message
          : "Could not save this transaction. Please try again."
      );
    }
  }

  async function deleteEntry(entry: SavingsEntry) {
    if (!window.confirm("Delete this savings transaction?")) return;

    try {
      await db.savingsEntries.delete(entry.id);
    } catch {
      window.alert("Could not delete this transaction. Please try again.");
    }
  }

  return (
    <div className="page">
      <header className="topbar">
        <div>
          <p className="eyebrow">PERSONAL FINANCE</p>
          <h1>Savings</h1>
          <p className="muted">
            Set goals, build savings, and track every deposit and withdrawal.
          </p>
        </div>
      </header>

      <div className="metrics-grid savings-metrics">
        <article className="metric-card">
          <div className="metric-top">
            Total savings
            <span className="savings-metric-icon green">
              <PiggyBank size={17} />
            </span>
          </div>
          <strong className="metric-value">
            {formatBDT(totalSavings)}
          </strong>
          <span className="metric-change">Current saved balance</span>
        </article>

        <article className="metric-card">
          <div className="metric-top">
            Total deposited
            <span className="savings-metric-icon blue">
              <ArrowDownToLine size={17} />
            </span>
          </div>
          <strong className="metric-value">
            {formatBDT(totalDeposited)}
          </strong>
          <span className="metric-change">All deposits recorded</span>
        </article>

        <article className="metric-card">
          <div className="metric-top">
            Total withdrawn
            <span className="savings-metric-icon orange">
              <ArrowUpFromLine size={17} />
            </span>
          </div>
          <strong className="metric-value">
            {formatBDT(totalWithdrawn)}
          </strong>
          <span className="metric-change">All withdrawals recorded</span>
        </article>

        <article className="metric-card">
          <div className="metric-top">
            Savings goals
            <span className="savings-metric-icon purple">
              <Target size={17} />
            </span>
          </div>
          <strong className="metric-value">
            {activeGoals.length} active
          </strong>
          <span className="metric-change">
            {completedGoals.length} completed
          </span>
        </article>
      </div>

      <section className="panel savings-goal-form-panel">
        <div className="panel-heading">
          <div>
            <h2>{editingGoalId ? "Edit savings goal" : "Create a savings goal"}</h2>
            <p className="muted">
              Give your savings a purpose and set a target.
            </p>
          </div>
        </div>

        <form className="savings-goal-form" onSubmit={saveGoal}>
          <div className="savings-goal-grid">
            <label>
              Goal name
              <input
                value={goalName}
                onChange={event => setGoalName(event.target.value)}
                placeholder="e.g. Emergency fund"
                required
              />
            </label>

            <label>
              Target amount (BDT)
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={targetAmount}
                onChange={event => setTargetAmount(event.target.value)}
                placeholder="Enter target amount"
                required
              />
            </label>

            <label>
              Target date <span className="optional-label">Optional</span>
              <input
                type="date"
                min={getTodayDate()}
                value={targetDate}
                onChange={event => setTargetDate(event.target.value)}
              />
            </label>

            <label>
              Description <span className="optional-label">Optional</span>
              <input
                value={description}
                onChange={event => setDescription(event.target.value)}
                placeholder="What are you saving for?"
              />
            </label>
          </div>

          {goalError && <p className="form-error">{goalError}</p>}

          <div className="savings-form-actions">
            {editingGoalId && (
              <button
                type="button"
                className="secondary-button"
                onClick={resetGoalForm}
              >
                Cancel
              </button>
            )}

            <button type="submit" className="primary-button">
              <Plus size={15} />
              {editingGoalId ? "Update goal" : "Create goal"}
            </button>
          </div>
        </form>
      </section>

      <section className="panel savings-goals-panel">
        <div className="panel-heading">
          <div>
            <h2>Your savings goals</h2>
            <p className="muted">
              {goalRecords.length} goal{goalRecords.length === 1 ? "" : "s"} created
            </p>
          </div>
        </div>

        <div className="savings-tabs">
          {[
            { value: "all", label: "All goals" },
            { value: "active", label: "Active" },
            { value: "completed", label: "Completed" }
          ].map(tab => (
            <button
              type="button"
              key={tab.value}
              className={filter === tab.value ? "savings-tab active" : "savings-tab"}
              onClick={() => setFilter(tab.value)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {filteredGoals.length === 0 ? (
          <div className="empty-state savings-empty">
            <div className="empty-icon">
              <Target size={22} />
            </div>
            <strong>
              {goalRecords.length === 0
                ? "No savings goals yet"
                : "No goals in this category"}
            </strong>
            <p>
              Create a savings goal to start tracking your progress.
            </p>
          </div>
        ) : (
          <div className="savings-goal-list">
            {filteredGoals.map(goal => {
              const completed = goal.balance >= goal.targetAmount;
              const progress = Math.min(
                Math.max(goal.percentage, 0),
                100
              );

              const goalHistory = entries.filter(
                entry => entry.goalId === goal.id
              );

              return (
                <article className="savings-goal-card" key={goal.id}>
                  <div className="savings-goal-heading">
                    <div className="savings-goal-title">
                      <div className="savings-goal-icon">
                        <Target size={18} />
                      </div>

                      <div>
                        <strong>{goal.name}</strong>
                        {goal.description && (
                          <p>{goal.description}</p>
                        )}
                      </div>
                    </div>

                    <div className="savings-goal-actions">
                      <button
                        type="button"
                        className="small-icon-button"
                        aria-label="Edit savings goal"
                        onClick={() => editGoal(goal)}
                      >
                        <Pencil size={15} />
                      </button>

                      <button
                        type="button"
                        className="small-icon-button danger"
                        aria-label="Delete savings goal"
                        onClick={() => deleteGoal(goal)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  <div className="savings-goal-balance">
                    <div>
                      <span>Saved so far</span>
                      <strong>{formatBDT(goal.balance)}</strong>
                    </div>

                    <div className="savings-target">
                      <span>Target amount</span>
                      <strong>{formatBDT(goal.targetAmount)}</strong>
                    </div>
                  </div>

                  <div className="savings-progress">
                    <div
                      className={`savings-progress-fill ${completed ? "completed" : ""}`}
                      style={{ width: `${progress}%` }}
                    />
                  </div>

                  <div className="savings-progress-footer">
                    <span>
                      {Math.round(goal.percentage)}% completed
                    </span>

                    <strong>
                      {completed
                        ? "Goal completed"
                        : `${formatBDT(goal.targetAmount - goal.balance)} to go`}
                    </strong>
                  </div>

                  {goal.targetDate && (
                    <p className="savings-target-date">
                      <CalendarDays size={13} />
                      Target date: {formatDate(goal.targetDate)}
                    </p>
                  )}

                  <div className="savings-goal-buttons">
                    <button
                      type="button"
                      className="savings-action-button deposit"
                      onClick={() => openEntry(goal, "deposit")}
                    >
                      <ArrowDownToLine size={15} />
                      Add money
                    </button>

                    <button
                      type="button"
                      className="savings-action-button withdraw"
                      disabled={goal.balance <= 0}
                      onClick={() => openEntry(goal, "withdrawal")}
                    >
                      <ArrowUpFromLine size={15} />
                      Withdraw
                    </button>

                    <button
                      type="button"
                      className="text-link"
                      onClick={() =>
                        setHistoryGoalId(
                          historyGoalId === goal.id ? null : goal.id
                        )
                      }
                    >
                      <History size={14} />
                      {historyGoalId === goal.id ? "Hide history" : "History"}
                    </button>
                  </div>

                  {historyGoalId === goal.id && (
                    <div className="savings-history">
                      <strong>Transaction history</strong>

                      {goalHistory.length === 0 ? (
                        <p className="muted">
                          No deposits or withdrawals recorded yet.
                        </p>
                      ) : (
                        goalHistory.map(entry => (
                          <div
                            className="savings-history-row"
                            key={entry.id}
                          >
                            <div
                              className={`savings-history-icon ${entry.type}`}
                            >
                              {entry.type === "deposit"
                                ? <ArrowDownToLine size={15} />
                                : <ArrowUpFromLine size={15} />}
                            </div>

                            <div className="savings-history-info">
                              <strong>
                                {entry.type === "deposit"
                                  ? "Deposit"
                                  : "Withdrawal"}
                              </strong>
                              <span>{formatDate(entry.date)}</span>
                              {entry.note && <small>{entry.note}</small>}
                            </div>

                            <strong
                              className={
                                entry.type === "deposit"
                                  ? "amount-positive"
                                  : "amount-negative"
                              }
                            >
                              {entry.type === "deposit" ? "+" : "-"}
                              {formatBDT(entry.amount)}
                            </strong>

                            <button
                              type="button"
                              className="small-icon-button danger"
                              aria-label="Delete savings transaction"
                              onClick={() => deleteEntry(entry)}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {entryGoal && (
        <div
          className="modal-backdrop"
          onClick={() => setEntryGoal(null)}
        >
          <section
            className="form-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="savings-entry-title"
            onClick={event => event.stopPropagation()}
          >
            <div className="modal-heading">
              <div>
                <h2 id="savings-entry-title">
                  {entryType === "deposit" ? "Add money" : "Withdraw money"}
                </h2>
                <p className="muted">
                  {entryGoal.name} · Available balance: {formatBDT(entryGoal.balance)}
                </p>
              </div>

              <button
                type="button"
                className="small-icon-button"
                aria-label="Close"
                onClick={() => setEntryGoal(null)}
              >
                <X size={17} />
              </button>
            </div>

            <form className="transaction-form" onSubmit={saveEntry}>
              <label>
                Amount (BDT)
                <input
                  type="number"
                  min="0.01"
                  max={entryType === "withdrawal" ? entryGoal.balance : undefined}
                  step="0.01"
                  value={entryAmount}
                  onChange={event => setEntryAmount(event.target.value)}
                  placeholder="Enter amount"
                  required
                />
              </label>

              <label>
                Date
                <input
                  type="date"
                  max={getTodayDate()}
                  value={entryDate}
                  onChange={event => setEntryDate(event.target.value)}
                  required
                />
              </label>

              <label>
                Note <span className="optional-label">Optional</span>
                <input
                  value={entryNote}
                  onChange={event => setEntryNote(event.target.value)}
                  placeholder="Add a short note"
                />
              </label>

              {entryError && (
                <p className="form-error">{entryError}</p>
              )}

              <div className="form-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setEntryGoal(null)}
                >
                  Cancel
                </button>

                <button type="submit" className="primary-button">
                  {entryType === "deposit" ? "Save deposit" : "Save withdrawal"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
