
import { useEffect } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import Sidebar from "./components/Sidebar";
import Dashboard from "./pages/Dashboard";
import Transactions from "./pages/Transactions";
import Budgets from "./pages/Budgets";
import Lending from "./pages/Lending";
import Savings from "./pages/Savings";
import Reports from "./pages/Reports";
import Settings from "./pages/Settings";

export default function App() {
  // Load the saved appearance preference when Taxxed starts.
  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem("taxxed-theme");

      document.documentElement.dataset.theme =
        savedTheme === "dark" ? "dark" : "light";
    } catch {
      document.documentElement.dataset.theme = "light";
    }
  }, []);

  return (
    <div className="app-shell">
      <Sidebar />

      <main className="main-content">
        <Routes>
          <Route path="/" element={<Dashboard />} />

          <Route path="/transactions" element={<Transactions />} />

          <Route
            path="/income"
            element={<Transactions initialKind="income" />}
          />

          <Route path="/budgets" element={<Budgets />} />

          <Route path="/lending" element={<Lending />} />

          <Route path="/savings" element={<Savings />} />

          <Route path="/reports" element={<Reports />} />

          <Route path="/settings" element={<Settings />} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}
