import type { ReactNode } from "react";

export default function MetricCard({
  label, value, change, icon, tone = "blue"
}: {
  label: string; value: string; change: string; icon: ReactNode; tone?: string;
}) {
  return (
    <section className="metric-card">
      <div className="metric-top"><span>{label}</span><span className={`metric-icon ${tone}`}>{icon}</span></div>
      <strong className="metric-value">{value}</strong>
      <span className="metric-change">{change}</span>
    </section>
  );
}