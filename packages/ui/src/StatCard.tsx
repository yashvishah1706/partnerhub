export type StatCardProps = { label: string; value: string; hint?: string };
/** One headline number with its label, read out together by screen readers. */
export function StatCard({ label, value, hint }: StatCardProps) {
  return (
    <section className="ph-stat" aria-label={`${label}: ${value}`}>
      <p className="ph-stat-label">{label}</p>
      <p className="ph-stat-value">{value}</p>
      {hint && <p className="ph-stat-hint">{hint}</p>}
    </section>
  );
}
