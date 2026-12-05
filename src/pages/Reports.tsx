
import { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Download,
  TrendingUp,
  ArrowDownLeft,
  ArrowUpRight,
  PiggyBank,
  HandCoins,
  Wallet,
  CalendarDays,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { db } from "../lib/db";
import { formatBDT } from "../lib/money";

type Period = "month" | "3months" | "6months" | "year" | "all";

function localDateString(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function monthKey(date: Date) {
  return `${date.getFullYear()}-${String(
    date.getMonth() + 1
  ).padStart(2, "0")}`;
}

function getPeriodStart(period: Period) {
  const today = new Date();

  if (period === "all") return "0000-01-01";

  if (period === "month") {
    return localDateString(
      new Date(today.getFullYear(), today.getMonth(), 1)
    );
  }

  if (period === "3months") {
    return localDateString(
      new Date(today.getFullYear(), today.getMonth() - 2, 1)
    );
  }

  if (period === "6months") {
    return localDateString(
      new Date(today.getFullYear(), today.getMonth() - 5, 1)
    );
  }

  return `${today.getFullYear()}-01-01`;
}

function formatMonth(key: string) {
  const [year, month] = key.split("-").map(Number);

  return new Intl.DateTimeFormat("en", {
    month: "short",
    year: "2-digit",
  }).format(new Date(year, month - 1, 1));
}

function downloadCSV(rows: string[][]) {
  const csv = rows
    .map(row =>
      row
        .map(value => `"${String(value ?? "").replace(/"/g, '""')}"`)
        .join(",")
    )
    .join("\r\n");

  const blob = new Blob(["\uFEFF" + csv], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = `taxxed-report-${localDateString(new Date())}.csv`;

  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);
}

export default function Reports() {
  const [period, setPeriod] = useState<Period>("month");

  const transactions =
    useLiveQuery(
      () => db.transactions.toArray(),
      []
    ) ?? [];

  const budgets =
    useLiveQuery(
      () => db.budgets.toArray(),
      []
    ) ?? [];

  const loans =
    useLiveQuery(
      () => db.loans.toArray(),
      []
    ) ?? [];

  const repayments =
    useLiveQuery(
      () => db.repayments.toArray(),
      []
    ) ?? [];

  const savingsGoals =
    useLiveQuery(
      () => db.savingsGoals.toArray(),
      []
    ) ?? [];

  const savingsEntries =
    useLiveQuery(
      () => db.savingsEntries.toArray(),
      []
    ) ?? [];

  const today = localDateString(new Date());
  const startDate = getPeriodStart(period);

  const inPeriod = (date: string) =>
    date >= startDate && date <= today;

  const periodTransactions = transactions.filter(
    item => inPeriod(item.occurredAt)
  );

  const periodSavings = savingsEntries.filter(
    item => inPeriod(item.date)
  );

  const periodLoans = loans.filter(
    item => inPeriod(item.date)
  );

  const periodRepayments = repayments.filter(
    item => inPeriod(item.date)
  );

  const income = periodTransactions
    .filter(item => item.kind === "income")
    .reduce((total, item) => total + item.amount, 0);

  const expenses = periodTransactions
    .filter(item => item.kind === "expense")
    .reduce((total, item) => total + item.amount, 0);

  const netCashFlow = income - expenses;

  const deposits = periodSavings
    .filter(item => item.type === "deposit")
    .reduce((total, item) => total + item.amount, 0);

  const withdrawals = periodSavings
    .filter(item => item.type === "withdrawal")
    .reduce((total, item) => total + item.amount, 0);

  const netSavingsActivity = deposits - withdrawals;

  const totalSavedBalance = savingsEntries.reduce(
    (balance, item) =>
      balance +
      (item.type === "deposit" ? item.amount : -item.amount),
    0
  );

  const totalRepaidByLoan = repayments.reduce(
    (totals, item) => {
      totals[item.loanId] =
        (totals[item.loanId] ?? 0) + item.amount;

      return totals;
    },
    {} as Record<string, number>
  );

  const lentOutstanding = loans
    .filter(item => item.direction === "lent")
    .reduce(
      (total, loan) =>
        total +
        Math.max(
          0,
          loan.amount - (totalRepaidByLoan[loan.id] ?? 0)
        ),
      0
    );

  const borrowedOutstanding = loans
    .filter(item => item.direction === "borrowed")
    .reduce(
      (total, loan) =>
        total +
        Math.max(
          0,
          loan.amount - (totalRepaidByLoan[loan.id] ?? 0)
        ),
      0
    );

  const currentMonth = monthKey(new Date());

  const currentMonthBudgets = budgets.filter(
    budget => budget.month === currentMonth
  );

  const currentMonthExpenses = transactions.filter(
    item =>
      item.kind === "expense" &&
      item.occurredAt.slice(0, 7) === currentMonth
  );

  const currentBudgetTotal = currentMonthBudgets.reduce(
    (total, item) => total + item.amount,
    0
  );

  const currentBudgetSpent = currentMonthBudgets.reduce(
    (total, budget) =>
      total +
      currentMonthExpenses
        .filter(item => item.category === budget.category)
        .reduce((sum, item) => sum + item.amount, 0),
    0
  );

  const monthlyData = useMemo(() => {
    const grouped: Record<
      string,
      { month: string; income: number; expenses: number }
    > = {};

    periodTransactions.forEach(item => {
      const key = item.occurredAt.slice(0, 7);

      if (!grouped[key]) {
        grouped[key] = {
          month: formatMonth(key),
          income: 0,
          expenses: 0,
        };
      }

      if (item.kind === "income") {
        grouped[key].income += item.amount;
      } else {
        grouped[key].expenses += item.amount;
      }
    });

    return Object.keys(grouped)
      .sort()
      .slice(-12)
      .map(key => grouped[key]);
  }, [periodTransactions]);

  const expenseCategories = useMemo(() => {
    const grouped: Record<string, number> = {};

    periodTransactions
      .filter(item => item.kind === "expense")
      .forEach(item => {
        grouped[item.category] =
          (grouped[item.category] ?? 0) + item.amount;
      });

    return Object.entries(grouped)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [periodTransactions]);

  const recentActivity = useMemo(() => {
    const activity = [
      ...periodTransactions.map(item => ({
        id: item.id,
        date: item.occurredAt,
        type: item.kind === "income" ? "Income" : "Expense",
        detail: item.category,
        amount: item.amount,
        note: item.note,
        sign: item.kind === "income" ? "+" : "-",
      })),

      ...periodSavings.map(item => ({
        id: item.id,
        date: item.date,
        type: item.type === "deposit" ? "Savings deposit" : "Savings withdrawal",
        detail:
          savingsGoals.find(goal => goal.id === item.goalId)?.name ??
          "Deleted savings goal",
        amount: item.amount,
        note: item.note,
        sign: item.type === "deposit" ? "+" : "-",
      })),

      ...periodLoans.map(item => ({
        id: item.id,
        date: item.date,
        type: item.direction === "lent" ? "Money lent" : "Money borrowed",
        detail: item.person,
        amount: item.amount,
        note: item.note,
        sign: item.direction === "lent" ? "-" : "+",
      })),

      ...periodRepayments.map(item => {
        const loan = loans.find(
          record => record.id === item.loanId
        );

        const received = loan?.direction === "lent";

        return {
          id: item.id,
          date: item.date,
          type: received ? "Repayment received" : "Repayment paid",
          detail: loan?.person ?? "Deleted lending record",
          amount: item.amount,
          note: item.note,
          sign: received ? "+" : "-",
        };
      }),
    ];

    return activity.sort((a, b) =>
      b.date.localeCompare(a.date)
    );
  }, [
    periodTransactions,
    periodSavings,
    periodLoans,
    periodRepayments,
    savingsGoals,
    loans,
  ]);

  function exportReport() {
    const rows: string[][] = [
      ["Date", "Record type", "Details", "Amount (BDT)", "Note"],
    ];

    recentActivity.forEach(item => {
      rows.push([
        item.date,
        item.type,
        item.detail,
        `${item.sign}${item.amount.toFixed(2)}`,
        item.note,
      ]);
    });

    downloadCSV(rows);
  }

  const hasChartData = monthlyData.some(
    item => item.income > 0 || item.expenses > 0
  );

  const chartColors = [
    "#279b78",
    "#f0a34b",
    "#3985e5",
    "#9271d2",
    "#e46b8a",
    "#62a6a0",
    "#8b929f",
  ];

  return (
    <div className="page">
      <header className="topbar reports-topbar">
        <div>
          <p className="eyebrow">PERSONAL FINANCE</p>
          <h1>Reports</h1>
          <p className="muted">
            Understand your financial activity and track your progress.
          </p>
        </div>

        <div className="reports-actions">
          <label className="reports-period">
            <CalendarDays size={15} />
            <select
              value={period}
              onChange={event =>
                setPeriod(event.target.value as Period)
              }
            >
              <option value="month">This month</option>
              <option value="3months">Last 3 months</option>
              <option value="6months">Last 6 months</option>
              <option value="year">This year</option>
              <option value="all">All time</option>
            </select>
          </label>

          <button
            type="button"
            className="primary-button"
            onClick={exportReport}
          >
            <Download size={16} />
            Export CSV
          </button>
        </div>
      </header>

      <div className="notice">
        <span className="notice-dot" />
        Reports use records saved on this device. Lending, repayments,
        and savings are shown separately from income and expenses.
      </div>

      <div className="metrics-grid reports-metrics">
        <article className="metric-card">
          <div className="metric-top">
            Income
            <span className="reports-icon green">
              <ArrowDownLeft size={17} />
            </span>
          </div>
          <strong className="metric-value">
            {formatBDT(income)}
          </strong>
          <span className="metric-change">Recorded income</span>
        </article>

        <article className="metric-card">
          <div className="metric-top">
            Expenses
            <span className="reports-icon orange">
              <ArrowUpRight size={17} />
            </span>
          </div>
          <strong className="metric-value">
            {formatBDT(expenses)}
          </strong>
          <span className="metric-change">Recorded expenses</span>
        </article>

        <article className="metric-card">
          <div className="metric-top">
            Net cash flow
            <span className="reports-icon blue">
              <Wallet size={17} />
            </span>
          </div>
          <strong
            className={`metric-value ${
              netCashFlow >= 0 ? "amount-positive" : "amount-negative"
            }`}
          >
            {formatBDT(netCashFlow)}
          </strong>
          <span className="metric-change">Income minus expenses</span>
        </article>

        <article className="metric-card">
          <div className="metric-top">
            Savings activity
            <span className="reports-icon purple">
              <PiggyBank size={17} />
            </span>
          </div>
          <strong className="metric-value">
            {formatBDT(netSavingsActivity)}
          </strong>
          <span className="metric-change">Deposits minus withdrawals</span>
        </article>
      </div>

      <div className="reports-chart-grid">
        <section className="panel reports-chart-panel">
          <div className="panel-heading">
            <div>
              <h2>Income vs expenses</h2>
              <p className="muted">
                Monthly comparison for the selected period
              </p>
            </div>
            <TrendingUp size={19} className="subtle-icon" />
          </div>

          {hasChartData ? (
            <div className="reports-chart-wrap">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData} barGap={7}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#e9edf3"
                  />
                  <XAxis
                    dataKey="month"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#7c8798", fontSize: 11 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#7c8798", fontSize: 10 }}
                    tickFormatter={value => `${value / 1000}k`}
                  />
                  <Tooltip
                    formatter={value =>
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
          ) : (
            <div className="reports-empty">
              No income or expense data for this period yet.
            </div>
          )}
        </section>

        <section className="panel reports-category-panel">
          <div className="panel-heading">
            <div>
              <h2>Expense breakdown</h2>
              <p className="muted">
                Spending by category
              </p>
            </div>
          </div>

          {expenseCategories.length > 0 ? (
            <>
              <div className="reports-pie-wrap">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={expenseCategories}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={55}
                      outerRadius={85}
                      paddingAngle={3}
                    >
                      {expenseCategories.map((item, index) => (
                        <Cell
                          key={item.name}
                          fill={chartColors[index % chartColors.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={value =>
                        formatBDT(Number(value))
                      }
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="reports-category-list">
                {expenseCategories.map((item, index) => (
                  <div className="reports-category-row" key={item.name}>
                    <span className="reports-category-name">
                      <i
                        style={{
                          background:
                            chartColors[index % chartColors.length],
                        }}
                      />
                      {item.name}
                    </span>
                    <strong>{formatBDT(item.value)}</strong>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="reports-empty">
              No expenses recorded for this period.
            </div>
          )}
        </section>
      </div>

      <section className="panel reports-finance-panel">
        <div className="panel-heading">
          <div>
            <h2>Savings and lending overview</h2>
            <p className="muted">
              Your current balances and activity in the selected period
            </p>
          </div>
        </div>

        <div className="reports-overview-grid">
          <div className="reports-overview-item">
            <span>
              <PiggyBank size={16} />
              Current savings balance
            </span>
            <strong>{formatBDT(totalSavedBalance)}</strong>
            <small>
              {formatBDT(deposits)} deposited and {formatBDT(withdrawals)} withdrawn in this period
            </small>
          </div>

          <div className="reports-overview-item">
            <span>
              <HandCoins size={16} />
              Money owed to you
            </span>
            <strong className="amount-positive">
              {formatBDT(lentOutstanding)}
            </strong>
            <small>Current outstanding lent amount</small>
          </div>

          <div className="reports-overview-item">
            <span>
              <HandCoins size={16} />
              Money you owe
            </span>
            <strong className="amount-negative">
              {formatBDT(borrowedOutstanding)}
            </strong>
            <small>Current outstanding borrowed amount</small>
          </div>

          <div className="reports-overview-item">
            <span>
              <Wallet size={16} />
              Current month budget
            </span>
            <strong>{formatBDT(currentBudgetTotal)}</strong>
            <small>
              {formatBDT(currentBudgetSpent)} spent out of{" "}
              {formatBDT(currentBudgetTotal)}
            </small>
          </div>
        </div>
      </section>

      <section className="panel reports-activity-panel">
        <div className="panel-heading">
          <div>
            <h2>Financial activity</h2>
            <p className="muted">
              {recentActivity.length} record
              {recentActivity.length === 1 ? "" : "s"} in this period
            </p>
          </div>
        </div>

        {recentActivity.length === 0 ? (
          <div className="reports-empty">
            No financial activity found for this period.
          </div>
        ) : (
          <div className="reports-activity-list">
            {recentActivity.slice(0, 30).map(item => (
              <div
                className="reports-activity-row"
                key={`${item.type}-${item.id}`}
              >
                <div className="reports-activity-info">
                  <strong>{item.type}</strong>
                  <span>{item.detail}</span>
                  <small>
                    {item.date}
                    {item.note ? ` · ${item.note}` : ""}
                  </small>
                </div>

                <strong
                  className={
                    item.sign === "+"
                      ? "amount-positive"
                      : "amount-negative"
                  }
                >
                  {item.sign}
                  {formatBDT(item.amount)}
                </strong>
              </div>
            ))}
          </div>
        )}

        {recentActivity.length > 30 && (
          <p className="reports-list-note">
            Showing the latest 30 records. Export CSV to see all records
            in the selected period.
          </p>
        )}
      </section>
    </div>
  );
}
