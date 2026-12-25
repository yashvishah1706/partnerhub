export type Bar = { label: string; value: number };
/** SVG bar chart with a text title and a hidden data table, so the numbers are not locked in the picture. */
export function BarChart({ title, bars, format = String, height = 160 }: { title: string; bars: Bar[]; format?: (n: number) => string; height?: number }) {
  const max = Math.max(1, ...bars.map((b) => b.value));
  const w = 100 / Math.max(1, bars.length);
  return (
    <figure className="ph-chart">
      <figcaption>{title}</figcaption>
      <svg role="img" aria-label={title} viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" width="100%" height={height}>
        {bars.map((b, i) => {
          const h = (b.value / max) * (height - 4);
          return <rect key={b.label} x={i * w + w * 0.1} y={height - h} width={w * 0.8} height={h} className="ph-bar"><title>{`${b.label}: ${format(b.value)}`}</title></rect>;
        })}
      </svg>
      <table className="ph-sr-only">
        <caption>{title}</caption>
        <tbody>{bars.map((b) => <tr key={b.label}><th scope="row">{b.label}</th><td>{format(b.value)}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}
