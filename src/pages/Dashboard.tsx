
import { useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { useNavigate } from "react-router-dom";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Bell,
  Plus,
  Wallet,
  PiggyBank,
  TrendingUp,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import MetricCard from "../components/MetricCard";
import StatusPill from "../components/StatusPill";
import { db } from "../lib/db";
import { formatBDT, formatDate } from "../lib/money";
import type { Transaction } from "../types";

function monthKey(date: Date) {
  return `${date.getFullYear()}-${String(
    date.getMonth() + 1
  ).padStart(2, "0")}`;
}

function buildMonthlyData(entries: Transaction[]) {
  const now = new Date();

  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(
      now.getFullYear(),
      now.getMonth() - (5 - index),
      1
    );

    const key = monthKey(date);

    const monthEntries = entries.filter(
      (t) => t.occurredAt.slice(0, 7) === key
    );

    return {
      month: new Intl.DateTimeFormat("en", {
        month: "short",
      }).format(date),

      income: monthEntries
        .filter((t) => t.kind === "income")
        .reduce((sum, t) => sum + t.amount, 0),

      expenses: monthEntries
        .filter((t) => t.kind === "expense")
        .reduce((sum, t) => sum + t.amount, 0),
    };
  });
}

export default function Dashboard() {
  const navigate = useNavigate();

  const currentMonth = monthKey(new Date());

  // Live transactions
  const allTransactions =
    useLiveQuery(
      () =>
        db.transactions
          .orderBy("occurredAt")
          .reverse()
          .toArray(),
      []
    ) ?? [];

  // Live budgets for current month
  const budgets =
    useLiveQuery(
      () =>
        db.budgets
          .where("month")
          .equals(currentMonth)
          .toArray(),
      [currentMonth]
    ) ?? [];

  const transactions = allTransactions.slice(0, 6);

  // Current month income and expenses
  const totals = useMemo(() => {
    const monthEntries = allTransactions.filter(
      (t) => t.occurredAt.slice(0, 7) === currentMonth
    );

    return {
      income: monthEntries
        .filter((t) => t.kind === "income")
        .reduce((sum, t) => sum + t.amount, 0),

      expenses: monthEntries
        .filter((t) => t.kind === "expense")
        .reduce((sum, t) => sum + t.amount, 0),
    };
  }, [allTransactions, currentMonth]);

  // Monthly chart
  const chartData = useMemo(
    () => buildMonthlyData(allTransactions),
    [allTransactions]
  );

  const hasChartData = chartData.some(
    (month) => month.income > 0 || month.expenses > 0
  );

  // Calculate category budget spending
  const budgetSummary = useMemo(() => {
    const monthlyExpenses = allTransactions.filter(
      (t) =>
        t.kind === "expense" &&
        t.occurredAt.slice(0, 7) === currentMonth
    );

    const items = budgets.map((budget) => {
      const spent = monthlyExpenses
        .filter((t) => t.category === budget.category)
        .reduce((sum, t) => sum + t.amount, 0);

      const percentage =
        budget.amount > 0
          ? (spent / budget.amount) * 100
          : 0;

      return {
        ...budget,
        spent,
        remaining: budget.amount - spent,
        percentage,
      };
    });

    const totalBudget = items.reduce(
      (sum, item) => sum + item.amount,
      0
    );

    const totalSpent = items.reduce(
      (sum, item) => sum + item.spent,
      0
    );

    return {
      items,
      totalBudget,
      totalSpent,
      remaining: totalBudget - totalSpent,
    };
  }, [budgets, allTransactions, currentMonth]);

  return (
    <div className="page">

      {/* Header */}
      <header className="topbar">
        <div>
          <p className="eyebrow">
            {new Intl.DateTimeFormat("en", {
              weekday: "long",
              month: "long",
              day: "numeric",
              year: "numeric",
            })
              .format(new Date())
              .toUpperCase()}
          </p>

          <h1>Good afternoon</h1>

          <p className="muted">
            Here's your financial snapshot.
          </p>
        </div>

        <div className="top-actions">
          <StatusPill />

          <button
            className="icon-button"
            aria-label="Notifications"
            title="Notifications are coming in a later phase"
          >
            <Bell size={18} />
          </button>

          <button
            className="primary-button"
            onClick={() =>
              navigate("/transactions?new=expense")
            }
          >
            <Plus size={17} />
            Add expense
          </button>
        </div>
      </header>

      <div className="notice">
        <span className="notice-dot" />
        Your dashboard reflects entries recorded on this device.
        Cloud sync is not enabled yet.
      </div>

      {/* Financial summary */}
      <div className="metrics-grid">

        <MetricCard
          label="Income this month"
          value={formatBDT(totals.income)}
          change="Based on recorded income"
          icon={<ArrowDownLeft size={18} />}
          tone="green"
        />

        <MetricCard
          label="Expenses this month"
          value={formatBDT(totals.expenses)}
          change="Based on recorded expenses"
          icon={<ArrowUpRight size={18} />}
          tone="orange"
        />

        <MetricCard
          label="Net movement this month"
          value={formatBDT(
            totals.income - totals.expenses
          )}
          change="Income minus expenses"
          icon={<Wallet size={18} />}
          tone="blue"
        />

        <MetricCard
          label="Monthly budget"
          value={
            budgets.length > 0
              ? formatBDT(budgetSummary.remaining)
              : "Not configured"
          }
          change={
            budgets.length > 0
              ? "Remaining across your budgets"
              : "Create your first budget"
          }
          icon={<PiggyBank size={18} />}
          tone="purple"
        />

      </div>

      {/* Charts and budget overview */}
      <div className="content-grid">

        <section className="panel chart-panel">
          <div className="panel-heading">
            <div>
              <h2>Income vs expenses</h2>
              <p className="muted">
                Recorded activity · last 6 months
              </p>
            </div>

            <span className="select-label">
              6 months
            </span>
          </div>

          {hasChartData ? (
            <>
              <div className="chart-wrap">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} barGap={7}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#e9edf3"
                    />

                    <XAxis
                      dataKey="month"
                      axisLine={false}
                      tickLine={false}
                      tick={{
                        fill: "#7c8798",
                        fontSize: 12,
                      }}
                    />

                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{
                        fill: "#7c8798",
                        fontSize: 11,
                      }}
                      tickFormatter={(value) =>
                        `${value / 1000}k`
                      }
                    />

                    <Tooltip
                      formatter={(value) =>
                        formatBDT(Number(value))
                      }
                    />

                    <Bar
                      dataKey="income"
                      name="Income"
                      fill="#279b78"
                      radius={[5, 5, 0, 0]}
                    />

                    <Bar
                      dataKey="expenses"
                      name="Expenses"
                      fill="#f0a34b"
                      radius={[5, 5, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="legend">
                <span>
                  <i className="green-dot" />
                  Income
                </span>

                <span>
                  <i className="orange-dot" />
                  Expenses
                </span>
              </div>
            </>
          ) : (
            <div className="empty-chart">
              <TrendingUp size={24} />
              <strong>Your chart will appear here</strong>
              <span>
                Add income or expenses to see your monthly comparison.
              </span>
            </div>
          )}
        </section>

        {/* Live budget overview */}
        <section className="panel budget-panel">
          <div className="panel-heading">
            <div>
              <h2>Budget overview</h2>
              <p className="muted">
                Your spending limits
              </p>
            </div>

            <TrendingUp size={19} className="subtle-icon" />
          </div>

          {budgets.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">
                <PiggyBank size={23} />
              </div>

              <strong>No budgets yet</strong>

              <p>
                Create a monthly category budget to track your spending.
              </p>

              <button
                className="secondary-button"
                onClick={() => navigate("/budgets")}
              >
                Create a budget
              </button>
            </div>
          ) : (
            <div className="dashboard-budget-list">

              <div className="dashboard-budget-summary">
                <div>
                  <span className="muted">Total budget</span>
                  <strong>
                    {formatBDT(budgetSummary.totalBudget)}
                  </strong>
                </div>

                <div>
                  <span className="muted">Spent</span>
                  <strong>
                    {formatBDT(budgetSummary.totalSpent)}
                  </strong>
                </div>
              </div>

              {budgetSummary.items.map((budget) => {
                const percentage = budget.percentage;

                const statusClass =
                  percentage >= 100
                    ? "over"
                    : percentage >= 85
                    ? "critical"
                    : percentage >= 75
                    ? "warning"
                    : "normal";

                return (
                  <div
                    className="dashboard-budget-item"
                    key={budget.id}
                  >
                    <div className="budget-item-heading">
                      <strong>{budget.category}</strong>

                      <span>
                        {Math.round(percentage)}%
                      </span>
                    </div>

                    <div className="budget-progress">
                      <div
                        className={`budget-progress-fill ${statusClass}`}
                        style={{
                          width: `${Math.min(percentage, 100)}%`,
                        }}
                      />
                    </div>

                    <div className="budget-item-footer">
                      <span className="muted">
                        {formatBDT(budget.spent)} spent
                      </span>

                      <strong>
                        {budget.remaining >= 0
                          ? `${formatBDT(budget.remaining)} left`
                          : `${formatBDT(
                              Math.abs(budget.remaining)
                            )} over`}
                      </strong>
                    </div>
                  </div>
                );
              })}

              <button
                className="secondary-button"
                onClick={() => navigate("/budgets")}
              >
                Manage budgets
              </button>

            </div>
          )}
        </section>

      </div>

      {/* Recent transactions */}
      <section className="panel transactions-panel">
        <div className="panel-heading">
          <div>
            <h2>Recent transactions</h2>
            <p className="muted">
              Latest entries saved on this device
            </p>
          </div>

          <button
            className="text-link"
            onClick={() => navigate("/transactions")}
          >
            View all
          </button>
        </div>

        {transactions.length === 0 ? (
          <div className="empty-transactions">
            No transactions yet. Add your first income or expense to get started.
          </div>
        ) : (
          <div className="transaction-list">
            {transactions.map((t) => (
              <div className="transaction-row" key={t.id}>
                <div
                  className={`transaction-symbol ${t.kind}`}
                >
                  {t.kind === "income" ? (
                    <ArrowDownLeft size={17} />
                  ) : (
                    <ArrowUpRight size={17} />
                  )}
                </div>

                <div className="transaction-name">
                  <strong>{t.category}</strong>

                  <small>
                    {t.note || t.kind} · {formatDate(t.occurredAt)}
                  </small>
                </div>

                <strong
                  className={
                    t.kind === "income"
                      ? "amount-positive"
                      : "amount-negative"
                  }
                >
                  {t.kind === "income" ? "+" : "−"}
                  {formatBDT(t.amount)}
                </strong>
              </div>
            ))}
          </div>
        )}
      </section>

    </div>
  );
}
