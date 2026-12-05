
import { useState, type FormEvent } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  HandCoins,
  Plus,
  ArrowDownLeft,
  ArrowUpRight,
  History,
  Trash2,
  X
} from "lucide-react";

import { db } from "../lib/db";
import { formatBDT, formatDate } from "../lib/money";
import type { Loan, LoanDirection, Repayment } from "../types";

type LoanWithBalance = Loan & {
  repaid: number;
  outstanding: number;
};

export default function Lending() {
  const loans = useLiveQuery(
    () => db.loans.orderBy("date").reverse().toArray(),
    []
  ) ?? [];

  const repayments = useLiveQuery(
    () => db.repayments.orderBy("date").reverse().toArray(),
    []
  ) ?? [];

  const [direction, setDirection] = useState<LoanDirection>("lent");
  const [person, setPerson] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [dueDate, setDueDate] = useState("");
  const [note, setNote] = useState("");
  const [filter, setFilter] = useState("all");
  const [error, setError] = useState("");

  const [repaymentLoan, setRepaymentLoan] =
    useState<LoanWithBalance | null>(null);

  const [repaymentAmount, setRepaymentAmount] = useState("");
  const [repaymentDate, setRepaymentDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [repaymentNote, setRepaymentNote] = useState("");
  const [repaymentError, setRepaymentError] = useState("");

  const [historyLoanId, setHistoryLoanId] = useState<string | null>(null);

  const loanRecords: LoanWithBalance[] = loans.map(loan => {
    const repaid = repayments
      .filter(item => item.loanId === loan.id)
      .reduce((total, item) => total + item.amount, 0);

    return {
      ...loan,
      repaid,
      outstanding: Math.max(0, loan.amount - repaid)
    };
  });

  const lentOutstanding = loanRecords
    .filter(loan => loan.direction === "lent")
    .reduce((total, loan) => total + loan.outstanding, 0);

  const borrowedOutstanding = loanRecords
    .filter(loan => loan.direction === "borrowed")
    .reduce((total, loan) => total + loan.outstanding, 0);

  const netPosition = lentOutstanding - borrowedOutstanding;

  const filteredLoans = loanRecords.filter(loan => {
    if (filter === "lent") return loan.direction === "lent";
    if (filter === "borrowed") return loan.direction === "borrowed";
    if (filter === "outstanding") return loan.outstanding > 0;
    return true;
  });

  async function saveLoan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const value = Number(amount);

    if (!person.trim()) {
      setError("Please enter the person's name.");
      return;
    }

    if (!Number.isFinite(value) || value <= 0) {
      setError("Enter an amount greater than zero.");
      return;
    }

    if (dueDate && dueDate < date) {
      setError("The due date cannot be earlier than the transaction date.");
      return;
    }

    const loan: Loan = {
      id: crypto.randomUUID(),
      direction,
      person: person.trim(),
      amount: Math.round(value * 100) / 100,
      date,
      dueDate,
      note: note.trim(),
      createdAt: new Date().toISOString()
    };

    try {
      await db.loans.add(loan);

      setPerson("");
      setAmount("");
      setDate(new Date().toISOString().slice(0, 10));
      setDueDate("");
      setNote("");
    } catch {
      setError("Could not save this record. Please try again.");
    }
  }

  async function saveRepayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!repaymentLoan) return;

    setRepaymentError("");

    const value = Number(repaymentAmount);

    if (!Number.isFinite(value) || value <= 0) {
      setRepaymentError("Enter a valid repayment amount.");
      return;
    }

    if (value > repaymentLoan.outstanding) {
      setRepaymentError(
        `The repayment cannot exceed ${formatBDT(repaymentLoan.outstanding)}.`
      );
      return;
    }

    const repayment: Repayment = {
      id: crypto.randomUUID(),
      loanId: repaymentLoan.id,
      amount: Math.round(value * 100) / 100,
      date: repaymentDate,
      note: repaymentNote.trim(),
      createdAt: new Date().toISOString()
    };

    try {
      await db.transaction("rw", db.loans, db.repayments, async () => {
        const latestLoan = await db.loans.get(repaymentLoan.id);

        if (!latestLoan) {
          throw new Error("This record no longer exists.");
        }

        const previousRepayments = await db.repayments
          .where("loanId")
          .equals(repaymentLoan.id)
          .toArray();

        const alreadyRepaid = previousRepayments.reduce(
          (total, item) => total + item.amount,
          0
        );

        const latestOutstanding = latestLoan.amount - alreadyRepaid;

        if (value > latestOutstanding) {
          throw new Error("The outstanding balance has changed. Please try again.");
        }

        await db.repayments.add(repayment);
      });

      setRepaymentLoan(null);
      setRepaymentAmount("");
      setRepaymentNote("");
      setRepaymentDate(new Date().toISOString().slice(0, 10));
    } catch (err) {
      setRepaymentError(
        err instanceof Error
          ? err.message
          : "Could not save this repayment."
      );
    }
  }

  async function deleteLoan(loan: LoanWithBalance) {
    if (!window.confirm(
      `Delete the record for ${loan.person} and its repayment history?`
    )) return;

    await db.transaction("rw", db.loans, db.repayments, async () => {
      await db.repayments.where("loanId").equals(loan.id).delete();
      await db.loans.delete(loan.id);
    });

    if (historyLoanId === loan.id) {
      setHistoryLoanId(null);
    }
  }

  async function deleteRepayment(repayment: Repayment) {
    if (!window.confirm("Delete this repayment record?")) return;
    await db.repayments.delete(repayment.id);
  }

  function openRepayment(loan: LoanWithBalance) {
    setRepaymentLoan(loan);
    setRepaymentAmount("");
    setRepaymentNote("");
    setRepaymentDate(new Date().toISOString().slice(0, 10));
    setRepaymentError("");
  }

  return (
    <div className="page">
      <header className="topbar">
        <div>
          <p className="eyebrow">PERSONAL FINANCE</p>
          <h1>Lending & borrowing</h1>
          <p className="muted">
            Keep track of money you lend and money you owe.
          </p>
        </div>
      </header>

      <div className="metrics-grid lending-metrics">
        <article className="metric-card">
          <div className="metric-top">People owe you</div>
          <strong className="metric-value">
            {formatBDT(lentOutstanding)}
          </strong>
          <span className="metric-change">Outstanding lent amount</span>
        </article>

        <article className="metric-card">
          <div className="metric-top">You owe others</div>
          <strong className="metric-value">
            {formatBDT(borrowedOutstanding)}
          </strong>
          <span className="metric-change">Outstanding borrowed amount</span>
        </article>

        <article className="metric-card">
          <div className="metric-top">Net position</div>
          <strong className={`metric-value ${netPosition >= 0 ? "amount-positive" : "amount-negative"}`}>
            {formatBDT(Math.abs(netPosition))}
          </strong>
          <span className="metric-change">
            {netPosition >= 0 ? "Net receivable" : "Net payable"}
          </span>
        </article>
      </div>

      <section className="panel lending-form-panel">
        <div className="panel-heading">
          <div>
            <h2>Add a record</h2>
            <p className="muted">
              Record money lent to someone or borrowed from someone.
            </p>
          </div>
        </div>

        <form className="lending-form" onSubmit={saveLoan}>
          <div className="lending-direction">
            <button
              type="button"
              className={direction === "lent" ? "direction-option active" : "direction-option"}
              onClick={() => setDirection("lent")}
            >
              <ArrowUpRight size={16} />
              I lent money
            </button>

            <button
              type="button"
              className={direction === "borrowed" ? "direction-option active" : "direction-option"}
              onClick={() => setDirection("borrowed")}
            >
              <ArrowDownLeft size={16} />
              I borrowed money
            </button>
          </div>

          <div className="lending-form-grid">
            <label>
              Person's name
              <input
                value={person}
                onChange={event => setPerson(event.target.value)}
                placeholder="e.g. Rahim"
                required
              />
            </label>

            <label>
              Amount (BDT)
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={amount}
                onChange={event => setAmount(event.target.value)}
                placeholder="Enter amount"
                required
              />
            </label>

            <label>
              Date
              <input
                type="date"
                value={date}
                onChange={event => setDate(event.target.value)}
                required
              />
            </label>

            <label>
              Due date <span className="optional-label">Optional</span>
              <input
                type="date"
                min={date}
                value={dueDate}
                onChange={event => setDueDate(event.target.value)}
              />
            </label>

            <label className="lending-note-field">
              Note <span className="optional-label">Optional</span>
              <input
                value={note}
                onChange={event => setNote(event.target.value)}
                placeholder="Add a short note"
              />
            </label>
          </div>

          {error && <p className="form-error">{error}</p>}

          <div className="lending-submit">
            <button type="submit" className="primary-button">
              <Plus size={15} />
              Add record
            </button>
          </div>
        </form>
      </section>

      <section className="panel lending-list-panel">
        <div className="panel-heading">
          <div>
            <h2>Your records</h2>
            <p className="muted">
              {loanRecords.length} total record{loanRecords.length === 1 ? "" : "s"}
            </p>
          </div>
        </div>

        <div className="lending-tabs">
          {[
            { value: "all", label: "All" },
            { value: "lent", label: "Money lent" },
            { value: "borrowed", label: "Money borrowed" },
            { value: "outstanding", label: "Outstanding" }
          ].map(tab => (
            <button
              type="button"
              key={tab.value}
              className={filter === tab.value ? "lending-tab active" : "lending-tab"}
              onClick={() => setFilter(tab.value)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {filteredLoans.length === 0 ? (
          <div className="empty-state lending-empty">
            <div className="empty-icon">
              <HandCoins size={22} />
            </div>
            <strong>No records found</strong>
            <p>
              Add a lending or borrowing record to start tracking balances.
            </p>
          </div>
        ) : (
          <div className="lending-record-list">
            {filteredLoans.map(loan => {
              const isLent = loan.direction === "lent";
              const history = repayments.filter(
                item => item.loanId === loan.id
              );

              return (
                <article className="lending-record" key={loan.id}>
                  <div className="lending-record-main">
                    <div className={`lending-record-icon ${isLent ? "lent" : "borrowed"}`}>
                      {isLent
                        ? <ArrowUpRight size={19} />
                        : <ArrowDownLeft size={19} />}
                    </div>

                    <div className="lending-record-info">
                      <strong>{loan.person}</strong>
                      <span className="lending-record-type">
                        {isLent ? "You lent" : "You borrowed"} · {formatDate(loan.date)}
                      </span>
                      {loan.dueDate && (
                        <span className="lending-record-due">
                          Due {formatDate(loan.dueDate)}
                        </span>
                      )}
                      {loan.note && (
                        <span className="lending-record-note">{loan.note}</span>
                      )}
                    </div>

                    <div className="lending-record-amounts">
                      <strong>{formatBDT(loan.outstanding)}</strong>
                      <span>Outstanding</span>
                      <small>
                        {formatBDT(loan.repaid)} repaid of {formatBDT(loan.amount)}
                      </small>
                    </div>
                  </div>

                  <div className="lending-record-actions">
                    {loan.outstanding > 0 && (
                      <button
                        type="button"
                        className="text-link"
                        onClick={() => openRepayment(loan)}
                      >
                        Record repayment
                      </button>
                    )}

                    <button
                      type="button"
                      className="text-link"
                      onClick={() =>
                        setHistoryLoanId(
                          historyLoanId === loan.id ? null : loan.id
                        )
                      }
                    >
                      <History size={14} />
                      {historyLoanId === loan.id ? "Hide history" : "History"}
                    </button>

                    <button
                      type="button"
                      className="small-icon-button danger"
                      aria-label="Delete record"
                      onClick={() => deleteLoan(loan)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>

                  {historyLoanId === loan.id && (
                    <div className="repayment-history">
                      <strong>Repayment history</strong>

                      {history.length === 0 ? (
                        <p className="muted">No repayments recorded yet.</p>
                      ) : (
                        history.map(item => (
                          <div className="repayment-history-row" key={item.id}>
                            <div>
                              <strong>{formatBDT(item.amount)}</strong>
                              <span>{formatDate(item.date)}</span>
                              {item.note && <small>{item.note}</small>}
                            </div>
                            <button
                              type="button"
                              className="small-icon-button danger"
                              aria-label="Delete repayment"
                              onClick={() => deleteRepayment(item)}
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

      {repaymentLoan && (
        <div className="modal-backdrop" onClick={() => setRepaymentLoan(null)}>
          <section
            className="form-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="repayment-title"
            onClick={event => event.stopPropagation()}
          >
            <div className="modal-heading">
              <div>
                <h2 id="repayment-title">Record repayment</h2>
                <p className="muted">
                  {repaymentLoan.person} · {formatBDT(repaymentLoan.outstanding)} outstanding
                </p>
              </div>
              <button
                type="button"
                className="small-icon-button"
                aria-label="Close"
                onClick={() => setRepaymentLoan(null)}
              >
                <X size={17} />
              </button>
            </div>

            <form className="transaction-form" onSubmit={saveRepayment}>
              <label>
                Repayment amount (BDT)
                <input
                  type="number"
                  min="0.01"
                  max={repaymentLoan.outstanding}
                  step="0.01"
                  value={repaymentAmount}
                  onChange={event => setRepaymentAmount(event.target.value)}
                  placeholder="Enter amount"
                  required
                />
              </label>

              <label>
                Repayment date
                <input
                  type="date"
                  value={repaymentDate}
                  onChange={event => setRepaymentDate(event.target.value)}
                  required
                />
              </label>

              <label>
                Note <span className="optional-label">Optional</span>
                <input
                  value={repaymentNote}
                  onChange={event => setRepaymentNote(event.target.value)}
                  placeholder="Add a note"
                />
              </label>

              {repaymentError && (
                <p className="form-error">{repaymentError}</p>
              )}

              <div className="form-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setRepaymentLoan(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="primary-button">
                  Save repayment
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
