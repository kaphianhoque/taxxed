
import { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Pencil,
  Plus,
  Search,
  Trash2
} from "lucide-react";

import TransactionForm from "../components/TransactionForm";
import { db } from "../lib/db";
import { formatBDT, formatDate } from "../lib/money";
import type { Transaction, TransactionKind } from "../types";

interface Props {
  initialKind?: TransactionKind | "all";
}

export default function Transactions({ initialKind = "all" }: Props) {
  const entries =
    useLiveQuery(
      () =>
        db.transactions
          .orderBy("occurredAt")
          .reverse()
          .toArray(),
      []
    ) ?? [];

  const [kind, setKind] = useState<TransactionKind | "all">(initialKind);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [adding, setAdding] = useState(false);

  const [addingKind, setAddingKind] = useState<TransactionKind>(
    initialKind === "income" ? "income" : "expense"
  );

  const filtered = useMemo(
    () =>
      entries.filter(
        (t) =>
          (kind === "all" || t.kind === kind) &&
          `${t.category} ${t.note} ${t.paymentMethod}`
            .toLowerCase()
            .includes(query.toLowerCase())
      ),
    [entries, kind, query]
  );

  const incomeTotal = filtered
    .filter((t) => t.kind === "income")
    .reduce((sum, t) => sum + t.amount, 0);

  const expenseTotal = filtered
    .filter((t) => t.kind === "expense")
    .reduce((sum, t) => sum + t.amount, 0);

  async function remove(item: Transaction) {
    if (
      window.confirm(
        `Delete this ${item.kind} entry of ${formatBDT(item.amount)}?`
      )
    ) {
      await db.transactions.delete(item.id);
    }
  }

  function openAdd(type: TransactionKind) {
    setKind(type);
    setAddingKind(type);
    setAdding(true);
  }

  const isIncomePage = initialKind === "income";

  return (
    <div className="page">
      <header className="topbar">
        <div>
          <p className="eyebrow">YOUR MONEY ACTIVITY</p>
          <h1>{isIncomePage ? "Income" : "Transactions"}</h1>
          <p className="muted">
            Record and manage your money entries.
          </p>
        </div>

        <div className="top-actions">
          {isIncomePage ? (
            <button
              className="primary-button"
              onClick={() => openAdd("income")}
            >
              <Plus size={16} />
              Add income
            </button>
          ) : (
            <>
              <button
                className="secondary-button"
                onClick={() => openAdd("income")}
              >
                <Plus size={15} />
                Add income
              </button>

              <button
                className="primary-button"
                onClick={() => openAdd("expense")}
              >
                <Plus size={16} />
                Add expense
              </button>
            </>
          )}
        </div>
      </header>

      <div className="metrics-grid two-metrics">
        <article className="metric-card">
          <div className="metric-top">
            Income in results
            <span className="metric-icon green">
              <ArrowDownLeft size={18} />
            </span>
          </div>

          <strong className="metric-value">
            {formatBDT(incomeTotal)}
          </strong>

          <span className="metric-change">
            {filtered.filter((t) => t.kind === "income").length} entries
          </span>
        </article>

        <article className="metric-card">
          <div className="metric-top">
            Expenses in results
            <span className="metric-icon orange">
              <ArrowUpRight size={18} />
            </span>
          </div>

          <strong className="metric-value">
            {formatBDT(expenseTotal)}
          </strong>

          <span className="metric-change">
            {filtered.filter((t) => t.kind === "expense").length} entries
          </span>
        </article>
      </div>

      <section className="panel transactions-page-panel">
        <div className="list-toolbar">
          <div className="filter-tabs">
            <button
              className={kind === "all" ? "filter-tab active" : "filter-tab"}
              onClick={() => setKind("all")}
            >
              All
            </button>

            <button
              className={kind === "income" ? "filter-tab active" : "filter-tab"}
              onClick={() => setKind("income")}
            >
              Income
            </button>

            <button
              className={kind === "expense" ? "filter-tab active" : "filter-tab"}
              onClick={() => setKind("expense")}
            >
              Expenses
            </button>
          </div>

          <label className="search-field">
            <Search size={16} />
            <input
              aria-label="Search transactions"
              placeholder="Search entries"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
        </div>

        {filtered.length === 0 ? (
          <div className="empty-transactions">
            {entries.length === 0
              ? "No entries yet. Add income or an expense to get started."
              : "No entries match your search."}
          </div>
        ) : (
          <div className="table-scroll">
            <table className="transactions-table">
              <thead>
                <tr>
                  <th>Transaction</th>
                  <th>Date</th>
                  <th>Account / method</th>
                  <th>Amount</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filtered.map((t) => (
                  <tr key={t.id}>
                    <td>
                      <div className="table-transaction">
                        <span className={`transaction-symbol ${t.kind}`}>
                          {t.kind === "income" ? (
                            <ArrowDownLeft size={16} />
                          ) : (
                            <ArrowUpRight size={16} />
                          )}
                        </span>

                        <span>
                          <strong>{t.category}</strong>
                          <small>
                            {t.note ||
                              (t.kind === "income" ? "Income" : "Expense")}
                          </small>
                        </span>
                      </div>
                    </td>

                    <td>{formatDate(t.occurredAt)}</td>

                    <td>{t.paymentMethod || "—"}</td>

                    <td
                      className={
                        t.kind === "income"
                          ? "amount-positive"
                          : "amount-negative"
                      }
                    >
                      {t.kind === "income" ? "+" : "−"}
                      {formatBDT(t.amount)}
                    </td>

                    <td>
                      <div className="row-actions">
                        <button
                          className="small-icon-button"
                          aria-label="Edit entry"
                          onClick={() => setEditing(t)}
                        >
                          <Pencil size={15} />
                        </button>

                        <button
                          className="small-icon-button danger"
                          aria-label="Delete entry"
                          onClick={() => remove(t)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {adding && (
        <TransactionForm
          kind={addingKind}
          onClose={() => setAdding(false)}
        />
      )}

      {editing && (
        <TransactionForm
          kind={editing.kind}
          existing={editing}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
