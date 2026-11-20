export default function StatCard({ tone = "blue", value, label, icon }) {
  return (
    <article className={`stat-card tone-${tone}`}>
      {icon && <span className="stat-icon" aria-hidden="true">{icon}</span>}
      <strong className="stat-value">{value}</strong>
      <span className="stat-label">{label}</span>
    </article>
  );
}
