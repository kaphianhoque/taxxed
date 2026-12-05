import { useEffect, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { db } from "../lib/db";
import { todayLocal } from "../lib/money";
import type { Transaction, TransactionKind } from "../types";

const expenseCategories = ["Food", "Transportation", "Shopping", "Education", "Personal care", "Health", "Bills", "Other"];
const incomeCategories = ["Salary", "Tuition", "Work-study", "Gift", "Freelance", "Other"];

interface Props {
  kind: TransactionKind;
  existing?: Transaction | null;
  onClose: () => void;
  onSaved?: () => void;
}

export default function TransactionForm({ kind, existing, onClose, onSaved }: Props) {
  const [amount, setAmount] = useState(existing ? String(existing.amount) : "");
  const [category, setCategory] = useState(existing?.category ?? (kind === "income" ? "Tuition" : "Food"));
  const [date, setDate] = useState(existing?.occurredAt ?? todayLocal());
  const [paymentMethod, setPaymentMethod] = useState(existing?.paymentMethod ?? "");
  const [note, setNote] = useState(existing?.note ?? "");
  const [error, setError] = useState("");
  const categories = kind === "income" ? incomeCategories : expenseCategories;

  useEffect(() => {
    if (existing && existing.kind !== kind) setError("This entry type cannot be changed while editing.");
  }, [existing, kind]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) { setError("Enter an amount greater than zero."); return; }
    if (!date) { setError("Choose a date."); return; }
    const now = new Date().toISOString();
    const item: Transaction = {
      id: existing?.id ?? crypto.randomUUID(), kind, amount: Math.round(value * 100) / 100,
      category, note: note.trim(), paymentMethod: paymentMethod.trim(), occurredAt: date,
      createdAt: existing?.createdAt ?? now, syncStatus: "pending"
    };
    if (existing) await db.transactions.put(item); else await db.transactions.add(item);
    onSaved?.();
    onClose();
  }

  return <div className="modal-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
    <section className="form-modal" role="dialog" aria-modal="true" aria-labelledby="transaction-form-title">
      <div className="modal-heading"><div><p className="eyebrow">{existing ? "EDIT ENTRY" : "NEW ENTRY"}</p><h2 id="transaction-form-title">{existing ? "Update" : "Add"} {kind === "income" ? "income" : "expense"}</h2></div><button className="icon-button" type="button" aria-label="Close" onClick={onClose}><X size={18}/></button></div>
      <form className="transaction-form" onSubmit={save}>
        <label>Amount (BDT)<input autoFocus type="number" min="0.01" step="0.01" inputMode="decimal" placeholder="0.00" value={amount} onChange={e => setAmount(e.target.value)} required /></label>
        <div className="form-two-col">
          <label>Category<select value={category} onChange={e => setCategory(e.target.value)}>{categories.map(c => <option key={c}>{c}</option>)}</select></label>
          <label>Date<input type="date" value={date} max="2100-12-31" onChange={e => setDate(e.target.value)} required /></label>
        </div>
        <label>Account / payment method <span className="optional-label">Optional</span><input value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)} placeholder="e.g. Cash, bKash, Bank" maxLength={50}/></label>
        <label>Note <span className="optional-label">Optional</span><input value={note} onChange={e => setNote(e.target.value)} placeholder="Add a short description" maxLength={140}/></label>
        {error && <p className="form-error">{error}</p>}
        <div className="form-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button type="submit" className="primary-button">{existing ? "Save changes" : "Save entry"}</button></div>
        <p className="local-note">Saved on this device. Cloud sync will be added in a later phase.</p>
      </form>
    </section>
  </div>;
}
