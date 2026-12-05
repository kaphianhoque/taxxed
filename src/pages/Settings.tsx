
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";

import {
  Download,
  Upload,
  UserRound,
  Palette,
  ShieldCheck,
  Database,
  Trash2,
  Save,
  Sun,
  Moon,
  HardDrive,
  AlertTriangle,
} from "lucide-react";

import { db } from "../lib/db";

import type {
  Transaction,
  Budget,
  Loan,
  Repayment,
  SavingsGoal,
  SavingsEntry,
} from "../types";

const PROFILE_KEY = "taxxed-profile";
const THEME_KEY = "taxxed-theme";

interface Profile {
  name: string;
  email: string;
}

type Theme = "light" | "dark";

interface TaxxedBackup {
  app: "Taxxed";
  version: 1;
  exportedAt: string;
  data: {
    transactions: Transaction[];
    budgets: Budget[];
    loans: Loan[];
    repayments: Repayment[];
    savingsGoals: SavingsGoal[];
    savingsEntries: SavingsEntry[];
  };
}

function readProfile(): Profile {
  try {
    const stored = localStorage.getItem(PROFILE_KEY);
    if (!stored) return { name: "", email: "" };

    const parsed = JSON.parse(stored);

    return {
      name: typeof parsed.name === "string" ? parsed.name : "",
      email: typeof parsed.email === "string" ? parsed.email : "",
    };
  } catch {
    return { name: "", email: "" };
  }
}

function readTheme(): Theme {
  try {
    return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

function isValidBackup(value: unknown): value is TaxxedBackup {
  if (!value || typeof value !== "object") return false;

  const backup = value as Partial<TaxxedBackup>;

  if (
    backup.app !== "Taxxed" ||
    backup.version !== 1 ||
    !backup.data ||
    typeof backup.data !== "object"
  ) {
    return false;
  }

  const tableNames = [
    "transactions",
    "budgets",
    "loans",
    "repayments",
    "savingsGoals",
    "savingsEntries",
  ] as const;

  return tableNames.every((table) => {
    const records = backup.data?.[table];

    return (
      Array.isArray(records) &&
      records.every(
        (record) =>
          record !== null &&
          typeof record === "object" &&
          typeof record.id === "string" &&
          record.id.length > 0
      )
    );
  });
}

function downloadJSON(data: TaxxedBackup) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = `taxxed-backup-${new Date()
    .toISOString()
    .slice(0, 10)}.json`;

  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);
}

export default function Settings() {
  const [profile, setProfile] = useState<Profile>(readProfile);
  const [theme, setTheme] = useState<Theme>(readTheme);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;

    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Appearance remains active for this session.
    }
  }, [theme]);

  function updateProfile(field: keyof Profile, value: string) {
    setProfile((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
      setMessage("Your profile has been saved on this device.");
      setError("");
    } catch {
      setError("Could not save your profile. Check browser storage.");
      setMessage("");
    }
  }

  function changeTheme(nextTheme: Theme) {
    setTheme(nextTheme);
    setMessage(
      nextTheme === "dark"
        ? "Dark appearance enabled."
        : "Light appearance enabled."
    );
    setError("");
  }

  async function exportBackup() {
    setBusy(true);
    setMessage("");
    setError("");

    try {
      const backup: TaxxedBackup = {
        app: "Taxxed",
        version: 1,
        exportedAt: new Date().toISOString(),
        data: {
          transactions: await db.transactions.toArray(),
          budgets: await db.budgets.toArray(),
          loans: await db.loans.toArray(),
          repayments: await db.repayments.toArray(),
          savingsGoals: await db.savingsGoals.toArray(),
          savingsEntries: await db.savingsEntries.toArray(),
        },
      };

      downloadJSON(backup);
      setMessage("Your complete Taxxed backup has been exported.");
    } catch {
      setError("Backup export failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function importBackup(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];

    if (!file) return;

    setBusy(true);
    setMessage("");
    setError("");

    try {
      const fileText = await file.text();
      const parsed: unknown = JSON.parse(fileText);

      if (!isValidBackup(parsed)) {
        throw new Error(
          "Invalid Taxxed backup. Please select a valid Taxxed JSON backup."
        );
      }

      const confirmed = window.confirm(
        "Restoring this backup will replace all existing financial records on this device. Export your current data first if you want to keep it. Continue?"
      );

      if (!confirmed) return;

      await db.transaction(
        "rw",
        [
          db.transactions,
          db.budgets,
          db.loans,
          db.repayments,
          db.savingsGoals,
          db.savingsEntries,
        ],
        async () => {
          await db.transactions.clear();
          await db.budgets.clear();
          await db.loans.clear();
          await db.repayments.clear();
          await db.savingsGoals.clear();
          await db.savingsEntries.clear();

          await db.transactions.bulkPut(parsed.data.transactions);
          await db.budgets.bulkPut(parsed.data.budgets);
          await db.loans.bulkPut(parsed.data.loans);
          await db.repayments.bulkPut(parsed.data.repayments);
          await db.savingsGoals.bulkPut(parsed.data.savingsGoals);
          await db.savingsEntries.bulkPut(parsed.data.savingsEntries);
        }
      );

      setMessage("Backup restored successfully.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not restore your backup."
      );
    } finally {
      setBusy(false);
      input.value = "";
    }
  }

  async function clearAllData() {
    const firstConfirmation = window.confirm(
      "This will permanently delete all transactions, budgets, lending records, repayments, savings goals, and savings history from this device. Continue?"
    );

    if (!firstConfirmation) return;

    const secondConfirmation = window.confirm(
      "Are you absolutely sure? Export a backup first if you may need these records later."
    );

    if (!secondConfirmation) return;

    setBusy(true);
    setMessage("");
    setError("");

    try {
      await db.transaction(
        "rw",
        [
          db.transactions,
          db.budgets,
          db.loans,
          db.repayments,
          db.savingsGoals,
          db.savingsEntries,
        ],
        async () => {
          await db.transactions.clear();
          await db.budgets.clear();
          await db.loans.clear();
          await db.repayments.clear();
          await db.savingsGoals.clear();
          await db.savingsEntries.clear();
        }
      );

      setMessage("All financial records have been cleared from this device.");
    } catch {
      setError("Could not clear your data. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page settings-page">
      <header className="topbar settings-topbar">
        <div>
          <p className="eyebrow">PERSONAL WORKSPACE</p>
          <h1>Settings</h1>
          <p className="muted">
            Manage your profile, preferences, and financial data.
          </p>
        </div>
      </header>

      {message && (
        <div className="settings-message success" role="status">
          <ShieldCheck size={17} />
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div className="settings-message error" role="alert">
          <AlertTriangle size={17} />
          <span>{error}</span>
        </div>
      )}

      <div className="settings-layout">
        <aside className="settings-nav" aria-label="Settings sections">
          <p className="settings-nav-title">SETTINGS MENU</p>
          <a href="#profile"><UserRound size={16} /> Profile</a>
          <a href="#appearance"><Palette size={16} /> Appearance</a>
          <a href="#backup"><Database size={16} /> Backup & restore</a>
          <a href="#privacy"><ShieldCheck size={16} /> Privacy & storage</a>
        </aside>

        <div className="settings-content">
          <section className="panel settings-panel" id="profile">
            <div className="settings-section-heading">
              <div className="settings-section-icon blue">
                <UserRound size={20} />
              </div>
              <div>
                <p className="settings-kicker">YOUR DETAILS</p>
                <h2>Personal profile</h2>
                <p className="muted">
                  Choose how your name appears in your workspace.
                </p>
              </div>
            </div>

            <form className="settings-form" onSubmit={saveProfile}>
              <label>
                <span>Display name</span>
                <input
                  type="text"
                  value={profile.name}
                  onChange={(event) =>
                    updateProfile("name", event.target.value)
                  }
                  placeholder="e.g. Alex Morgan"
                  autoComplete="name"
                />
                <small>
                  This is the name shown in your Taxxed workspace.
                </small>
              </label>

              <label>
                <span>Email address <em>Optional</em></span>
                <input
                  type="email"
                  value={profile.email}
                  onChange={(event) =>
                    updateProfile("email", event.target.value)
                  }
                  placeholder="e.g. alex@example.com"
                  autoComplete="email"
                />
                <small>
                  For display purposes only. Taxxed does not use this for login.
                </small>
              </label>

              <div className="settings-form-actions">
                <button type="submit" className="primary-button">
                  <Save size={16} /> Save changes
                </button>
              </div>
            </form>

            <div className="settings-inline-note">
              <ShieldCheck size={15} />
              <span>
                Your profile is saved on this device. It is not an online account.
              </span>
            </div>
          </section>

          <section className="panel settings-panel" id="appearance">
            <div className="settings-section-heading">
              <div className="settings-section-icon purple">
                <Palette size={20} />
              </div>
              <div>
                <p className="settings-kicker">MAKE IT YOURS</p>
                <h2>Appearance</h2>
                <p className="muted">
                  Choose the look that feels comfortable to you.
                </p>
              </div>
            </div>

            <div className="settings-theme-options">
              <button
                type="button"
                className={`settings-theme-option ${
                  theme === "light" ? "selected" : ""
                }`}
                onClick={() => changeTheme("light")}
                aria-pressed={theme === "light"}
              >
                <span className="settings-theme-preview light-preview">
                  <Sun size={22} />
                </span>
                <span className="settings-theme-copy">
                  <strong>Light mode</strong>
                  <small>Bright, clean, and simple</small>
                </span>
                {theme === "light" && (
                  <ShieldCheck className="settings-selected-icon" size={18} />
                )}
              </button>

              <button
                type="button"
                className={`settings-theme-option ${
                  theme === "dark" ? "selected" : ""
                }`}
                onClick={() => changeTheme("dark")}
                aria-pressed={theme === "dark"}
              >
                <span className="settings-theme-preview dark-preview">
                  <Moon size={22} />
                </span>
                <span className="settings-theme-copy">
                  <strong>Dark mode</strong>
                  <small>A darker, softer interface</small>
                </span>
                {theme === "dark" && (
                  <ShieldCheck className="settings-selected-icon" size={18} />
                )}
              </button>
            </div>
          </section>

          <section className="panel settings-panel" id="backup">
            <div className="settings-section-heading">
              <div className="settings-section-icon green">
                <Database size={20} />
              </div>
              <div>
                <p className="settings-kicker">YOUR FINANCIAL RECORDS</p>
                <h2>Backup & restore</h2>
                <p className="muted">
                  Make a copy of your data or restore a previous backup.
                </p>
              </div>
            </div>

            <div className="settings-backup-card">
              <div className="settings-backup-description">
                <div className="settings-backup-icon">
                  <HardDrive size={21} />
                </div>
                <div>
                  <strong>Complete Taxxed backup</strong>
                  <p>
                    Includes transactions, budgets, lending, repayments,
                    savings goals, and savings history.
                  </p>
                </div>
              </div>

              <div className="settings-action-row">
                <button
                  type="button"
                  className="primary-button"
                  onClick={exportBackup}
                  disabled={busy}
                >
                  <Download size={16} />
                  {busy ? "Please wait..." : "Export backup"}
                </button>

                <button
                  type="button"
                  className="secondary-button settings-restore-button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={busy}
                >
                  <Upload size={16} /> Restore backup
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  hidden
                  onChange={importBackup}
                />
              </div>
            </div>

            <p className="settings-help">
              Restoring replaces the financial records currently stored on
              this device. Export a backup first if you want to keep a copy.
            </p>
          </section>

          <section className="panel settings-panel" id="privacy">
            <div className="settings-section-heading">
              <div className="settings-section-icon orange">
                <ShieldCheck size={20} />
              </div>
              <div>
                <p className="settings-kicker">YOUR DATA, YOUR CONTROL</p>
                <h2>Privacy & storage</h2>
                <p className="muted">
                  See where your information is kept.
                </p>
              </div>
            </div>

            <div className="settings-info-row">
              <div className="settings-info-icon">
                <HardDrive size={18} />
              </div>
              <div className="settings-info-copy">
                <strong>On-device storage</strong>
                <p>
                  Your financial records are stored in this browser on this device.
                </p>
              </div>
              <span className="settings-status">Active</span>
            </div>

            <div className="settings-info-row">
              <div className="settings-info-icon">
                <Database size={18} />
              </div>
              <div className="settings-info-copy">
                <strong>Cloud synchronization</strong>
                <p>
                  Access across multiple devices is not available yet.
                </p>
              </div>
              <span className="settings-status pending">Not available</span>
            </div>

            <div className="settings-danger-zone">
              <div className="settings-danger-copy">
                <div className="settings-danger-title">
                  <AlertTriangle size={17} />
                  <strong>Clear all financial data</strong>
                </div>
                <p>
                  This permanently deletes your transactions, budgets, loans,
                  repayments, and savings records from this device.
                </p>
              </div>

              <button
                type="button"
                className="settings-danger-button"
                onClick={clearAllData}
                disabled={busy}
              >
                <Trash2 size={16} /> Clear data
              </button>
            </div>
          </section>

          <footer className="settings-about">
            <div className="settings-about-logo">T</div>
            <div>
              <strong>TAXXED</strong>
              <p>Your money. Your rules. Your control.</p>
              <small>Personal finance workspace · Local mode</small>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}
