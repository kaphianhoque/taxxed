import { NavLink } from "react-router-dom";
import {
  LayoutDashboard, ArrowLeftRight, Wallet, ChartNoAxesCombined,
  HandCoins, PiggyBank, Settings, CircleHelp
} from "lucide-react";

const links = [
  { to: "/", label: "Overview", icon: LayoutDashboard },
  { to: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { to: "/income", label: "Income", icon: Wallet },
  { to: "/budgets", label: "Budgets", icon: ChartNoAxesCombined },
  { to: "/lending", label: "Lending & borrowing", icon: HandCoins },
  { to: "/savings", label: "Savings", icon: PiggyBank },
  { to: "/reports", label: "Reports", icon: ChartNoAxesCombined },
  { to: "/settings", label: "Settings", icon: Settings }
];

export default function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark">T</span><span>TAXXED</span></div>
      <p className="nav-caption">WORKSPACE</p>
      <nav>
        {links.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === "/"}>
            <Icon size={18} /><span>{label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <div className="help-link"><CircleHelp size={17} /> Help & support</div>
        <div className="profile-mini"><div className="avatar">U</div><div><strong>Your account</strong><small>Personal workspace</small></div></div>
      </div>
    </aside>
  );
}